import { expect, type Page, test } from "@playwright/test";

/**
 * erase-on-switch 4.2: on the Verdict of "before", the link "after the hunt" first erases the
 * Card's creature of promise 7.4 to bones, on the live page and with the address unchanged, and
 * then one Screen transition opens the Verdict of "after" with that creature killed.
 */

type Erase = {
  hash: string;
  inCard: boolean;
  names: string[];
  durations: unknown[];
  count: number;
  kinds: number;
};

type Change = {
  hash: string;
  erasing: number;
  cardErasing: boolean;
  fillOpacities: string[];
  playStates: string[];
};

type ProbeWindow = {
  __changes: Change[];
  __erases: Erase[];
  __clicks: { href: string | null; prevented: boolean }[];
};

const SIZES = [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
] as const;

const SWITCH = ".page[data-screen='verdict'] .verdict__switch-link";
const ID = "oath-7.4-negative-discount-allowed";
const CARD = `.page[data-screen='verdict'] article.verdict__card[aria-label='Promise 7.4']:has(a[href='#/mutant/${ID}'])`;

async function open(page: Page, width: number, height: number, which: "before" | "after") {
  await page.addInitScript(() => {
    const w = window as unknown as ProbeWindow;
    w.__changes = [];
    w.__erases = [];
    w.__clicks = [];
    const eraseOf = (root: Element): CSSAnimation[] =>
      root
        .getAnimations({ subtree: true })
        .filter(
          (animation): animation is CSSAnimation =>
            (animation as CSSAnimation).animationName === "erase-to-bones",
        );
    const start = document.startViewTransition?.bind(document);
    if (start) {
      document.startViewTransition = ((callback: () => void) => {
        const card = document.querySelector(".verdict__card .creature");
        const kinds = card === null ? [] : [...card.querySelectorAll("svg [data-kind]")];
        w.__changes.push({
          hash: location.hash,
          erasing: document.querySelectorAll(".creature--erasing").length,
          cardErasing: card?.classList.contains("creature--erasing") ?? false,
          fillOpacities: [...new Set(kinds.map((kind) => getComputedStyle(kind).fillOpacity))],
          playStates: card === null ? [] : eraseOf(card).map((animation) => animation.playState),
        });
        return start(callback);
      }) as typeof document.startViewTransition;
    }
    new MutationObserver((records) => {
      for (const record of records) {
        const element = record.target;
        if (!(element instanceof Element)) continue;
        if (!element.classList.contains("creature--erasing")) continue;
        if (record.oldValue?.includes("creature--erasing")) continue;
        const animations = element.getAnimations({ subtree: true }) as CSSAnimation[];
        w.__erases.push({
          hash: location.hash,
          inCard: element.closest(".verdict__card") !== null,
          names: [...new Set(animations.map((animation) => animation.animationName))],
          durations: [
            ...new Set(animations.map((animation) => animation.effect?.getTiming().duration)),
          ],
          count: animations.length,
          kinds: element.querySelectorAll("svg [data-kind]").length,
        });
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
      attributeOldValue: true,
    });
    document.addEventListener("click", (event) => {
      const link = (event.target as Element | null)?.closest?.("a") ?? null;
      if (link === null) return;
      w.__clicks.push({ href: link.getAttribute("href"), prevented: event.defaultPrevented });
    });
  });
  await page.setViewportSize({ width, height });
  await page.goto(`/#/demo/${which}`);
  await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText(`${which} the hunt`);
  await page.waitForLoadState("networkidle");
}

const probe = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as ProbeWindow;
    return { changes: w.__changes, erases: w.__erases, clicks: w.__clicks };
  });

async function landedOnAfter(page: Page) {
  await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText("after the hunt");
  await expect(page).toHaveURL(/#\/verdict$/);
  await expect(page.locator(`${CARD} .creature svg title`)).toContainText("killed");
  await expect(page.locator(`${CARD} .verdict__card-state-word`)).toHaveAttribute(
    "data-state",
    "killed",
  );
  await expect(page.locator(".creature--erasing")).toHaveCount(0);
}

async function checkErasedThenSwitched(page: Page) {
  await expect(page.locator(`${CARD} .creature.creature--erasing`)).toHaveCount(1);
  await landedOnAfter(page);
  const { changes, erases, clicks } = await probe(page);
  expect(erases, "one erase, on the Card's creature, while the address stays").toEqual([
    {
      hash: "#/verdict",
      inCard: true,
      names: ["erase-to-bones"],
      durations: [600],
      count: erases[0]?.kinds,
      kinds: erases[0]?.kinds,
    },
  ]);
  expect(erases[0]?.kinds ?? 0).toBeGreaterThan(0);
  expect(changes, "one Screen transition, started once the erase has ended and held").toEqual([
    {
      hash: "#/demo/after",
      erasing: 1,
      cardErasing: true,
      fillOpacities: ["0"],
      playStates: Array.from({ length: erases[0]?.kinds ?? 0 }, () => "finished"),
    },
  ]);
  expect(clicks, "the activation is held, then the same link is followed").toEqual([
    { href: "#/demo/after", prevented: true },
    { href: "#/demo/after", prevented: false },
  ]);
}

for (const size of SIZES) {
  test(`4.2 clicking after the hunt erases the Card's creature of 7.4, then one change opens the after run with its skeleton (${size.width})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height, "before");
    await expect(page.locator(`${CARD} .creature svg title`)).toContainText("survivor");
    await page.locator(SWITCH, { hasText: "after the hunt" }).click();
    await checkErasedThenSwitched(page);
  });

  test(`4.2 Enter on the focused link after the hunt erases and switches like a click (${size.width})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height, "before");
    await page.locator(SWITCH, { hasText: "after the hunt" }).focus();
    await page.keyboard.press("Enter");
    await checkErasedThenSwitched(page);
  });

  test(`4.2 under reduced motion nothing erases and the switch is at once (${size.width})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, size.width, size.height, "before");
    await page.locator(SWITCH, { hasText: "after the hunt" }).click();
    await landedOnAfter(page);
    const { changes, erases, clicks } = await probe(page);
    expect(erases).toEqual([]);
    expect(changes).toEqual([]);
    expect(clicks).toEqual([{ href: "#/demo/after", prevented: false }]);
  });

  test(`4.2 from after the hunt to before the hunt nothing erases (${size.width})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height, "after");
    await page.locator(SWITCH, { hasText: "before the hunt" }).click();
    await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText("before the hunt");
    await expect(page).toHaveURL(/#\/verdict$/);
    await expect(page.locator(`${CARD} .creature svg title`)).toContainText("survivor");
    const { changes, erases, clicks } = await probe(page);
    expect(erases).toEqual([]);
    expect(changes).toHaveLength(1);
    expect(changes[0]?.erasing).toBe(0);
    expect(clicks).toEqual([{ href: "#/demo/before", prevented: false }]);
  });
}
