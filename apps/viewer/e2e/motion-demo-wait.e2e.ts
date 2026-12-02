import { expect, type Page, test } from "@playwright/test";

/**
 * 50.13: a link to a demo address changes into the Verdict of that Run. When the animation
 * starts (`ready`), the browser has captured the new screen: it must already be that Verdict,
 * never the Landing that the demo address draws while the Run loads.
 */

type Captured = { screen: string | null; run: string | null; hash: string };
type ProbeWindow = { __captured: Captured[]; __changes: number };

const SIZES = [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
] as const;

const SWITCH = ".page[data-screen='verdict'] .verdict__switch-link";

async function probe(page: Page, width: number, height: number) {
  await page.addInitScript(() => {
    const w = window as unknown as ProbeWindow;
    w.__captured = [];
    w.__changes = 0;
    const start = document.startViewTransition?.bind(document);
    if (start) {
      document.startViewTransition = ((callback: () => void) => {
        w.__changes += 1;
        const transition = start(callback);
        transition.ready.then(
          () =>
            w.__captured.push({
              screen: document.querySelector(".page")?.getAttribute("data-screen") ?? null,
              run:
                document.querySelector(".verdict__switch-link[aria-current='true']")?.textContent ??
                null,
              hash: location.hash,
            }),
          () => undefined,
        );
        return transition;
      }) as typeof document.startViewTransition;
    }
  });
  await page.setViewportSize({ width, height });
}

const captured = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as ProbeWindow;
    return { captured: w.__captured, changes: w.__changes };
  });

async function finished(page: Page, run: string) {
  await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText(run);
  await expect(page).toHaveURL(/#\/verdict$/);
  await page.waitForTimeout(600);
}

for (const size of SIZES) {
  for (const [from, to] of [
    ["before", "after"],
    ["after", "before"],
  ] as const) {
    test(`50.13 the switch from ${from} to ${to} the hunt changes the Verdict into the other Run's Verdict, never into the Landing (${size.width})`, async ({
      page,
    }) => {
      await probe(page, size.width, size.height);
      await page.goto(`/#/demo/${from}`);
      await finished(page, `${from} the hunt`);
      await page.locator(SWITCH, { hasText: `${to} the hunt` }).click();
      await finished(page, `${to} the hunt`);
      const { captured: seen, changes } = await captured(page);
      expect(changes).toBe(1);
      expect(seen).toEqual([{ screen: "verdict", run: `${to} the hunt`, hash: "#/verdict" }]);
    });
  }

  test(`50.13 the Landing's link "after the hunt" changes the Landing into the Verdict of that Run (${size.width})`, async ({
    page,
  }) => {
    await probe(page, size.width, size.height);
    await page.goto("/#/");
    await expect(page.locator(".replay__plate svg")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.locator("a[href='#/demo/after']").first().click();
    await finished(page, "after the hunt");
    const { captured: seen, changes } = await captured(page);
    expect(changes).toBe(1);
    expect(seen).toEqual([{ screen: "verdict", run: "after the hunt", hash: "#/verdict" }]);
  });

  test(`50.13 under reduced motion the switch records no transition and still ends on the other Run (${size.width})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await probe(page, size.width, size.height);
    await page.goto("/#/demo/before");
    await finished(page, "before the hunt");
    await page.locator(SWITCH, { hasText: "after the hunt" }).click();
    await finished(page, "after the hunt");
    expect((await captured(page)).changes).toBe(0);
  });
}
