import { expect, type Page, test } from "@playwright/test";
import { installOriginGuard } from "./helpers/origin-guard.js";

const ORIGIN = "http://127.0.0.1:4173";
/** The drawing of the Step shown: a direct child of the inner frame, never the Outgoing one. */
const DRAWING = ".replay__plate-inner > .creature svg";
const LIT_EYES = `${DRAWING} circle[data-kind="eye"]`;
const ANY_EYE = '.replay__plate [data-kind="eye"]';

/** Waits for the Replay on its first Step, Unnoticed. */
async function expectUnnoticed(page: Page): Promise<void> {
  await expect(page.locator(".replay")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "2 · Unnoticed", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

async function openLanding(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/");
  await expectUnnoticed(page);
}

async function drawingBox(page: Page) {
  const box = await page.locator(DRAWING).boundingBox();
  if (box === null) throw new Error("no drawing on the plate");
  return box;
}

/** The `transform` attribute of each element of `selector`, null where it has none. */
const transformsOf = (page: Page, selector: string): Promise<(string | null)[]> =>
  page
    .locator(selector)
    .evaluateAll((elements) => elements.map((el) => el.getAttribute("transform")));

/** The x of `translate(x y)`, or NaN for any other value. */
const shiftX = (transform: string | null): number => {
  const match = /^translate\((-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)\)$/.exec(transform ?? "");
  return match === null ? Number.NaN : Number(match[1]);
};

test("landing-eyes 1.8 the lit eyes of Unnoticed look left when the mouse is left of the plate and right when it is right", async ({
  page,
}) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openLanding(page);
  const box = await drawingBox(page);
  const middle = box.y + box.height / 2;

  const atRest = await transformsOf(page, LIT_EYES);
  expect(atRest.length, "lit eyes on Unnoticed").toBeGreaterThan(0);
  expect(atRest, "no transform before any move").toEqual(atRest.map(() => null));

  await page.mouse.move(Math.max(1, box.x - 80), middle);
  await expect
    .poll(async () => (await transformsOf(page, LIT_EYES)).map(shiftX).every((x) => x < 0))
    .toBe(true);

  await page.mouse.move(box.x + box.width + 80, middle);
  await expect
    .poll(async () => (await transformsOf(page, LIT_EYES)).map(shiftX).every((x) => x > 0))
    .toBe(true);

  const right = await transformsOf(page, LIT_EYES);
  for (const x of right.map(shiftX)) expect(x, "at most MAX_EYE_SHIFT").toBeLessThanOrEqual(3);
  expect(foreign).toEqual([]);
});

test("landing-eyes 1.8 no eye moves on Broken nor under reduced motion", async ({ page }) => {
  const foreign = installOriginGuard(page, ORIGIN);
  await openLanding(page);
  const toBroken = page.getByRole("button", { name: "1 · Broken", exact: true });
  await toBroken.click();
  await expect(toBroken).toHaveAttribute("aria-pressed", "true");
  const box = await drawingBox(page);
  await page.mouse.move(Math.max(1, box.x - 80), box.y + box.height / 2);
  await page.mouse.move(box.x + box.width + 80, box.y + box.height / 2);
  const lids = await transformsOf(page, ANY_EYE);
  expect(lids.length, "lids on Broken").toBeGreaterThan(0);
  expect(lids, "no transform on Broken").toEqual(lids.map(() => null));

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expectUnnoticed(page);
  const calm = await drawingBox(page);
  await page.mouse.move(Math.max(1, calm.x - 80), calm.y + calm.height / 2);
  await page.mouse.move(calm.x + calm.width + 80, calm.y + calm.height / 2);
  const still = await transformsOf(page, LIT_EYES);
  expect(still.length, "lit eyes under reduced motion").toBeGreaterThan(0);
  expect(still, "no transform under reduced motion").toEqual(still.map(() => null));
  expect(foreign).toEqual([]);
});
