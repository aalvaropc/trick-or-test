import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";

type StepName = "Broken" | "Unnoticed" | "Caught";

const TOGGLE_LABELS: Record<StepName, string> = {
  Broken: "1 · Broken",
  Unnoticed: "2 · Unnoticed",
  Caught: "3 · Caught",
};

const MAIN_LABEL: Record<StepName, RegExp> = {
  Broken: /^Run the \d+ tests$/,
  Unnoticed: /^Add the missing test$/,
  Caught: /^Replay from step 1$/,
};

const NEXT: Record<StepName, StepName> = {
  Broken: "Unnoticed",
  Unnoticed: "Caught",
  Caught: "Broken",
};

/** Counts the changes the live region receives, from the moment it is called. */
async function watchLiveRegion(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __live?: { count: number; observer: MutationObserver } };
    w.__live?.observer.disconnect();
    const region = document.querySelector('.replay [role="status"]');
    if (region === null) throw new Error("the Replay has no live region");
    const state = { count: 0, observer: new MutationObserver(() => {}) };
    state.observer = new MutationObserver((records) => {
      state.count += records.length;
    });
    state.observer.observe(region, { childList: true, characterData: true, subtree: true });
    w.__live = state;
  });
}

const liveChanges = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const w = window as unknown as { __live?: { count: number; observer: MutationObserver } };
    // takeRecords flushes mutations the observer has not delivered yet.
    const pending = w.__live?.observer.takeRecords().length ?? 0;
    if (w.__live !== undefined) w.__live.count += pending;
    return w.__live?.count ?? 0;
  });

/** Elements of the Replay whose computed transition or animation is not "none or 0s". */
const motionOffenders = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll(".replay, .replay *")]
      .filter((el) => {
        const style = getComputedStyle(el);
        const transitions = style.transitionDuration
          .split(",")
          .some((value) => Number.parseFloat(value) > 0);
        const animations = style.animationName.split(",").some((value) => value.trim() !== "none");
        return transitions || animations;
      })
      .map((el) => el.tagName.toLowerCase() + (el.className ? `.${String(el.className)}` : "")),
  );

async function expectShown(page: Page, step: StepName, where: string): Promise<void> {
  for (const name of Object.keys(TOGGLE_LABELS) as StepName[]) {
    await expect(
      page.getByRole("button", { name: TOGGLE_LABELS[name], exact: true }),
      `${where}: aria-pressed of ${name}`,
    ).toHaveAttribute("aria-pressed", String(name === step));
  }
  await expect(page.locator(".replay__toggle[aria-pressed='true']"), where).toHaveCount(1);
  await expect(page.locator(".replay__main"), `${where}: main button label`).toHaveText(
    MAIN_LABEL[step],
  );
}

async function walkSteps(page: Page, mode: string): Promise<void> {
  const live = page.locator('.replay [role="status"]');
  const heading = page.locator(".replay__heading");
  const main = page.locator(".replay__main");

  await expect(page.locator(".replay")).toBeVisible();
  await page.waitForLoadState("networkidle");

  // 2.2: Unnoticed is shown first, and the live region is silent on first render.
  await expectShown(page, "Unnoticed", `${mode}: first render`);
  await expect(live, `${mode}: live region on first render`).toHaveText("");
  expect(await motionOffenders(page), `${mode}: motion on first render`).toEqual([]);

  // 2.3: toggle order, then the main button, in tab order.
  const tabOrder = await page.evaluate(() =>
    [...document.querySelectorAll(".replay button")].map((b) => b.textContent?.trim() ?? ""),
  );
  expect(tabOrder.slice(0, 3), `${mode}: toggles come first`).toEqual(Object.values(TOGGLE_LABELS));
  expect(tabOrder[3], `${mode}: main button follows the toggles`).toMatch(/^Add the missing test$/);

  await watchLiveRegion(page);
  let changes = 0;
  let current: StepName = "Unnoticed";

  const arrive = async (next: StepName, how: string): Promise<void> => {
    changes += 1;
    current = next;
    await expectShown(page, next, `${mode}: ${how}`);
    const headingText = (await heading.textContent()) ?? "";
    expect(headingText, `${mode}: ${how} heading`).not.toBe("");
    await expect(live, `${mode}: ${how} announces the heading`).toHaveText(headingText);
    expect(await liveChanges(page), `${mode}: ${how} announces once`).toBe(changes);
    expect(await motionOffenders(page), `${mode}: motion after ${how}`).toEqual([]);
  };

  // 2.4: the main button goes through its three labels and wraps to Broken.
  for (let i = 0; i < 3; i += 1) {
    const next = NEXT[current];
    await main.click();
    await arrive(next, `main button to ${next}`);
    await expect(main, `${mode}: focus stays on the main button`).toBeFocused();
  }
  expect(current).toBe("Unnoticed");

  // 2.5: each toggle shows its Step from any Step, focus stays on it, a repeat changes nothing.
  for (const from of Object.keys(TOGGLE_LABELS) as StepName[]) {
    for (const to of Object.keys(TOGGLE_LABELS) as StepName[]) {
      const toggle = page.getByRole("button", { name: TOGGLE_LABELS[to], exact: true });
      if (current !== from) {
        await page.getByRole("button", { name: TOGGLE_LABELS[from], exact: true }).click();
        await arrive(from, `toggle to ${from}`);
      }
      if (from === to) {
        await toggle.click();
        await expectShown(page, to, `${mode}: repeat click on ${to}`);
        await expect(toggle).toBeFocused();
        expect(await liveChanges(page), `${mode}: repeat click on ${to} is silent`).toBe(changes);
        continue;
      }
      await toggle.click();
      await arrive(to, `toggle ${from} to ${to}`);
      await expect(toggle, `${mode}: focus stays on the ${to} toggle`).toBeFocused();
    }
  }

  // 2.11: native Enter and Space activate, and focus stays when the label changes.
  await page.getByRole("button", { name: TOGGLE_LABELS.Broken, exact: true }).click();
  await arrive("Broken", "toggle to Broken");
  await main.focus();
  await page.keyboard.press("Enter");
  await arrive("Unnoticed", "Enter on the main button");
  await expect(main).toBeFocused();
  await page.keyboard.press("Space");
  await arrive("Caught", "Space on the main button");
  await expect(main).toBeFocused();
}

test("2.2 the three Steps are reachable by toggle and by the main button", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/#/");
    await page.reload();
    await expect(page.locator("h1.page__title")).toBeVisible();
    const matches = await page.evaluate(
      () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    expect(matches, "the reduced-motion setting is emulated").toBe(reducedMotion === "reduce");
    await walkSteps(page, reducedMotion);
  }

  expect(foreign).toEqual([]);
});
