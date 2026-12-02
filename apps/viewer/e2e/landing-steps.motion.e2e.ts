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
/**
 * Elements of the Replay whose computed transition or animation is not "none or 0s".
 * An element that is, or lies inside, a Drawing of the plate is named "drawing:<tag>.<class>";
 * any other element is named "<tag>.<class>".
 */
const motionOffenders = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll(".replay, .replay *")]
      .filter((el) => {
        const style = getComputedStyle(el);
        const transitions = style.transitionDuration
          .split(",")
          .some((value) => Number.parseFloat(value) > 0);
        // animation-name stays set after a one-iteration animation with fill-mode both has ended,
        // so a running animation is read from the Web Animations API instead.
        const animations = el.getAnimations().some((a) => a.playState === "running");
        return transitions || animations;
      })
      .map((el) => {
        const drawing = el.closest(".replay__plate .creature svg") !== null;
        const cls = el.getAttribute("class");
        return `${drawing ? "drawing:" : ""}${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
      }),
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
/** Waits until the motion of the Replay has ended, then requires it to be empty. */
async function expectNoMotion(page: Page, where: string): Promise<void> {
  await expect.poll(() => motionOffenders(page), { message: where, timeout: 4000 }).toEqual([]);
}
async function walkSteps(page: Page, mode: string): Promise<void> {
  const live = page.locator('.replay [role="status"]');
  const heading = page.locator(".replay__heading");
  const main = page.locator(".replay__main");
  const reduced = mode === "reduce";
  await expect(page.locator(".replay")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // 2.2: Unnoticed is shown first, and the live region is silent on first render.
  await expectShown(page, "Unnoticed", `${mode}: first render`);
  await expect(live, `${mode}: live region on first render`).toHaveText("");
  await expectNoMotion(page, `${mode}: motion on first render`);
  // 2.3: toggle order, then the main button, in tab order.
  const tabOrder = await page.evaluate(() =>
    [...document.querySelectorAll(".replay button")].map((b) => b.textContent?.trim() ?? ""),
  );
  expect(tabOrder.slice(0, 3), `${mode}: toggles come first`).toEqual(Object.values(TOGGLE_LABELS));
  expect(tabOrder[3], `${mode}: main button follows the toggles`).toMatch(/^Add the missing test$/);
  await watchLiveRegion(page);
  let changes = 0;
  let current: StepName = "Unnoticed";
  /** Runs the action that changes the Step, reads the motion while it runs, then checks the rest. */
  const change = async (
    action: () => Promise<void>,
    next: StepName,
    how: string,
  ): Promise<void> => {
    const from = current;
    changes += 1;
    current = next;
    await action();
    const running = await motionOffenders(page);
    const forward =
      (from === "Broken" && next === "Unnoticed") || (from === "Unnoticed" && next === "Caught");
    if (reduced || !forward) {
      expect(running, `${mode}: motion while ${how} runs`).toEqual([]);
    } else {
      expect(running.length, `${mode}: ${how} moves the plate Drawings`).toBeGreaterThan(0);
      expect(
        running.filter((name) => !name.startsWith("drawing:")),
        `${mode}: ${how} moves nothing but the plate Drawings`,
      ).toEqual([]);
    }
    await expectShown(page, next, `${mode}: ${how}`);
    const headingText = (await heading.textContent()) ?? "";
    expect(headingText, `${mode}: ${how} heading`).not.toBe("");
    await expect(live, `${mode}: ${how} announces the heading`).toHaveText(headingText);
    expect(await liveChanges(page), `${mode}: ${how} announces once`).toBe(changes);
    await expectNoMotion(page, `${mode}: motion after ${how}`);
  };
  // 2.4: the main button goes through its three labels and wraps to Broken.
  for (let i = 0; i < 3; i += 1) {
    const next = NEXT[current];
    await change(() => main.click(), next, `main button to ${next}`);
    await expect(main, `${mode}: focus stays on the main button`).toBeFocused();
  }
  expect(current).toBe("Unnoticed");
  // 2.5: each toggle shows its Step from any Step, focus stays on it, a repeat changes nothing.
  for (const from of Object.keys(TOGGLE_LABELS) as StepName[]) {
    for (const to of Object.keys(TOGGLE_LABELS) as StepName[]) {
      const toggle = page.getByRole("button", { name: TOGGLE_LABELS[to], exact: true });
      if (current !== from) {
        await change(
          () => page.getByRole("button", { name: TOGGLE_LABELS[from], exact: true }).click(),
          from,
          `toggle to ${from}`,
        );
      }
      if (from === to) {
        await toggle.click();
        await expectShown(page, to, `${mode}: repeat click on ${to}`);
        await expect(toggle).toBeFocused();
        expect(await liveChanges(page), `${mode}: repeat click on ${to} is silent`).toBe(changes);
        continue;
      }
      await change(() => toggle.click(), to, `toggle ${from} to ${to}`);
      await expect(toggle, `${mode}: focus stays on the ${to} toggle`).toBeFocused();
    }
  }
  // 2.11: native Enter and Space activate, and focus stays when the label changes.
  await change(
    () => page.getByRole("button", { name: TOGGLE_LABELS.Broken, exact: true }).click(),
    "Broken",
    "toggle to Broken",
  );
  await main.focus();
  await change(() => page.keyboard.press("Enter"), "Unnoticed", "Enter on the main button");
  await expect(main).toBeFocused();
  await change(() => page.keyboard.press("Space"), "Caught", "Space on the main button");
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
