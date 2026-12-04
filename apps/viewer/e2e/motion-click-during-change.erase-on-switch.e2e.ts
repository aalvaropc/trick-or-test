import { expect, type Page, test } from "@playwright/test";

/**
 * 50.12: a person who presses a second link while the screen changes. `page.mouse` presses at a
 * fixed point and does not wait for the link to be free, as Playwright's `click` would.
 *
 * Successor of the retired `motion-click-during-change.e2e.ts` (erase-on-switch 3.3): the change
 * from "before the hunt" to "after the hunt" starts after the erase of the Card's creature, so the
 * tests that press "after the hunt" first wait until that change has started and time from there.
 */

type ProbeWindow = {
  __changes: number;
  __active: number;
  __animating: number;
  /** The screen in the page when each change started to animate. */
  __readyScreens: (string | null)[];
};

const SIZES = [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
] as const;
/** 60 ms falls while the change waits for the other Run (50.13); the others while it animates. */
const GAPS_MS = [60, 160, 260, 400] as const;

const SWITCH = ".page[data-screen='verdict'] .verdict__switch-link";

async function open(page: Page, width: number, height: number) {
  await page.addInitScript(() => {
    const w = window as unknown as ProbeWindow;
    w.__changes = 0;
    w.__active = 0;
    w.__animating = 0;
    w.__readyScreens = [];
    const start = document.startViewTransition?.bind(document);
    if (start) {
      document.startViewTransition = ((callback: () => void) => {
        w.__changes += 1;
        w.__active += 1;
        const transition = start(callback);
        let animating = false;
        transition.ready.then(
          () => {
            animating = true;
            w.__animating += 1;
            w.__readyScreens.push(
              document.querySelector(".page")?.getAttribute("data-screen") ?? null,
            );
          },
          () => undefined,
        );
        const end = () => {
          w.__active -= 1;
          if (animating) w.__animating -= 1;
          animating = false;
        };
        transition.finished.then(end, end);
        return transition;
      }) as typeof document.startViewTransition;
    }
  });
  await page.setViewportSize({ width, height });
  await page.goto("/#/demo/before");
  await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText("before the hunt");
  await page.waitForLoadState("networkidle");
}

async function centre(page: Page, name: string): Promise<[number, number]> {
  const link = page.locator(SWITCH, { hasText: name });
  await link.scrollIntoViewIfNeeded();
  const box = await link.boundingBox();
  if (box === null) throw new Error(`no box for ${name}`);
  return [box.x + box.width / 2, box.y + box.height / 2];
}

const state = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as ProbeWindow;
    return {
      changes: w.__changes,
      active: w.__active,
      animating: w.__animating,
      readyScreens: w.__readyScreens,
    };
  });

for (const size of SIZES) {
  for (const gap of GAPS_MS) {
    test(`50.12 a second link pressed ${gap} ms into the change is followed and gets its own change (${size.width})`, async ({
      page,
    }) => {
      await open(page, size.width, size.height);
      const after = await centre(page, "after the hunt");
      const before = await centre(page, "before the hunt");
      await page.mouse.click(...after);
      await page.waitForFunction(() => (window as unknown as ProbeWindow).__changes === 1, null, {
        polling: "raf",
      });
      await page.waitForTimeout(gap);
      expect((await state(page)).active, "the first change is still running").toBe(1);
      await page.mouse.click(...before);
      await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText("before the hunt", {
        timeout: 3000,
      });
      await expect.poll(async () => (await state(page)).changes).toBe(2);
    });
  }

  test(`50.12 a press away from any link while the change animates ends it at once and opens nothing (${size.width})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height);
    const after = await centre(page, "after the hunt");
    const title = await page.locator(".page[data-screen='verdict'] h1.page__title").boundingBox();
    if (title === null) throw new Error("no title");
    await page.mouse.click(...after);
    await page.waitForFunction(() => (window as unknown as ProbeWindow).__changes === 1, null, {
      polling: "raf",
    });
    await expect.poll(async () => (await state(page)).animating, { timeout: 2000 }).toBe(1);
    await page.mouse.click(title.x + 4, title.y + title.height / 2);
    await expect.poll(async () => (await state(page)).active, { timeout: 150 }).toBe(0);
    await page.waitForTimeout(500);
    await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText("after the hunt");
    expect((await state(page)).changes).toBe(1);
    expect(await page.evaluate(() => location.hash)).toBe("#/verdict");
  });

  test(`50.12 a press while the change waits for the other Run never shows the Landing (${size.width})`, async ({
    page,
  }) => {
    await open(page, size.width, size.height);
    const after = await centre(page, "after the hunt");
    const title = await page.locator(".page[data-screen='verdict'] h1.page__title").boundingBox();
    if (title === null) throw new Error("no title");
    await page.mouse.click(...after);
    await page.waitForFunction(() => (window as unknown as ProbeWindow).__active === 1, null, {
      polling: "raf",
    });
    const pressed = await state(page);
    expect(pressed.readyScreens, "and still waits for the other Run").toEqual([]);
    await page.mouse.click(title.x + 4, title.y + title.height / 2);
    await expect.poll(async () => (await state(page)).active, { timeout: 3000 }).toBe(0);
    const ended = await state(page);
    expect(ended.readyScreens, "the change animated into the Verdict, not the Landing").toEqual([
      "verdict",
    ]);
    expect(ended.changes).toBe(1);
    await expect(page.locator(`${SWITCH}[aria-current='true']`)).toHaveText("after the hunt");
  });
}
