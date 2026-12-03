import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import {
  type ActivateResult,
  type Frame,
  installMotionProbe,
  type PlateSnapshot,
  type ProbeWindow,
} from "./helpers/motion-probe.js";
import { installOriginGuard } from "./helpers/origin-guard.js";
import { buildRouteList, VIEWPORTS } from "./helpers/routes.js";

const ORIGIN = "http://127.0.0.1:4173";
const SCREEN_MS = 560;
const SCREEN_RISE_PX = 8;
const APPEAR_MS = 400;
const STEP_MS = 540;

/** A message for a difference of one unit or more, and undefined for equal values. */
// biome-ignore lint/suspicious/noExportsInTest: a pure helper kept as an export, as in the file it succeeds; no file imports it
export function motionMismatch(actual: number, expected: number): string | undefined {
  return actual === expected ? undefined : `motion mismatch: expected ${expected}, got ${actual}`;
}

const verdictJson = readFileSync(
  new URL("../public/demo/before/verdict.json", import.meta.url),
  "utf8",
);
const mutantRoutes = buildRouteList(verdictJson).filter((route) => route.startsWith("#/mutant/"));

async function prepare(
  page: Page,
  viewport: { width: number; height: number },
  reducedMotion: "no-preference" | "reduce",
): Promise<void> {
  await page.emulateMedia({ reducedMotion });
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.addInitScript(installMotionProbe);
}

const activate = (page: Page, href: string): Promise<ActivateResult> =>
  page.evaluate((target) => (window as unknown as ProbeWindow).__motion.activate(target), href);

const press = (page: Page, label: string): Promise<PlateSnapshot> =>
  page.evaluate((target) => (window as unknown as ProbeWindow).__motion.press(target), label);

const snapshot = (page: Page): Promise<PlateSnapshot> =>
  page.evaluate(() => (window as unknown as ProbeWindow).__motion.snapshot());

const startsNamed = (page: Page, name: string): Promise<number[]> =>
  page.evaluate(
    (target) =>
      (window as unknown as ProbeWindow).__motion.starts
        .filter((start) => start.name === target)
        .map((start) => start.duration),
    name,
  );

const offendersNow = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as ProbeWindow).__motion.offenders());

/** Waits until every Screen transition so far has finished. */
async function untilFinished(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    (window as unknown as ProbeWindow).__motion.calls.every((call) => call.finished),
  );
}

/** Waits until the plate holds one svg and no animation runs on it. */
async function untilSettled(page: Page, where: string): Promise<PlateSnapshot> {
  await expect
    .poll(
      async () => {
        const now = await snapshot(page);
        return now.all.length + now.svgCount;
      },
      { message: where, timeout: 4000 },
    )
    .toBe(1);
  return snapshot(page);
}

async function openLanding(page: Page): Promise<void> {
  await page.goto("/#/");
  await expect(page.locator(".replay__plate svg")).toBeVisible();
}

/** `#/demo/before` loads the demo Run, then a script sets `#/verdict`: a change made at once. */
async function openVerdict(page: Page): Promise<void> {
  await page.goto("/#/demo/before");
  await expect(page).toHaveURL(/#\/verdict$/);
  await expect(page.getByRole("link", { name: "History", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

const plateSvgHtml = (page: Page): Promise<string> =>
  page.evaluate(() => document.querySelector(".replay__plate svg")?.outerHTML ?? "");

function expectFades(result: ActivateResult, where: string): void {
  expect(result.called, `${where}: one call of startViewTransition`).toBe(true);
  const names = result.fades.map((fade) => fade.pseudo);
  expect(names, `${where}: old(root) fades`).toContain("::view-transition-old(root)");
  expect(names, `${where}: new(root) fades`).toContain("::view-transition-new(root)");
  for (const fade of result.fades) {
    expect(motionMismatch(fade.duration, SCREEN_MS), `${where}: ${fade.pseudo}`).toBeUndefined();
  }
}

/** One frozen frame of the screen change: opacity and translation of the two root snapshots. */
type ScreenFrame = {
  at: number;
  oldOpacity: number;
  newOpacity: number;
  oldTransform: string;
  newX: number;
  newY: number;
};

test("55.9 the check reports a mismatch of one unit", () => {
  expect(motionMismatch(559, 560)).toBeDefined();
  expect(motionMismatch(1, 2)).toBeDefined();
  expect(motionMismatch(560, 560)).toBeUndefined();
  expect(motionMismatch(2, 2)).toBeUndefined();
});

for (const viewport of VIEWPORTS) {
  test(`55.2 a change between screens records one call and a change of 560 ms on the view-transition pseudo-elements, and none for the first draw, another Autopsy id or #/hunt and #/history (${viewport.name})`, async ({
    page,
  }) => {
    expect(mutantRoutes.length, "two Autopsy routes in the demo run").toBeGreaterThanOrEqual(2);
    const foreign = installOriginGuard(page, ORIGIN);
    await prepare(page, viewport, "no-preference");
    await openVerdict(page);
    const first = await page.evaluate(
      () => (window as unknown as ProbeWindow).__motion.calls.length,
    );
    expect(motionMismatch(first, 0), "first draw records no call").toBeUndefined();

    const plain = await activate(page, "#/plain");
    expectFades(plain, "Verdict to Plain view");
    expect(motionMismatch(plain.callCount, 1)).toBeUndefined();
    await untilFinished(page);

    const hunt = await activate(page, "#/hunt");
    expectFades(hunt, "Plain view to #/hunt");
    expect(motionMismatch(hunt.callCount, 2)).toBeUndefined();
    await untilFinished(page);

    const history = await activate(page, "#/history");
    expect(history.called, "#/hunt to #/history records no call").toBe(false);
    expect(motionMismatch(history.callCount, 2)).toBeUndefined();

    const back = await activate(page, "#/verdict");
    expectFades(back, "History to Verdict");
    expect(motionMismatch(back.callCount, 3)).toBeUndefined();
    await untilFinished(page);

    const [firstMutant, secondMutant] = mutantRoutes;
    const autopsy = await activate(page, firstMutant ?? "");
    expectFades(autopsy, "Verdict to Autopsy");
    expect(motionMismatch(autopsy.callCount, 4)).toBeUndefined();
    await untilFinished(page);

    const other = await activate(page, secondMutant ?? "");
    expect(other.called, "another Autopsy id records no call").toBe(false);
    expect(motionMismatch(other.callCount, 4)).toBeUndefined();
    expect(foreign).toEqual([]);
  });

  test(`55.10 in a screen change the new screen fades in and rises by 8 px into place, while the old one only fades out (${viewport.name})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document);
      if (start === undefined) return;
      document.startViewTransition = ((update?: ViewTransitionUpdateCallback) => {
        const transition = start(update);
        (window as unknown as { __screenChange?: ViewTransition }).__screenChange = transition;
        return transition;
      }) as typeof document.startViewTransition;
    });
    await openVerdict(page);
    await page.getByRole("link", { name: "History", exact: true }).click();
    await page.waitForFunction(
      () => (window as unknown as { __screenChange?: ViewTransition }).__screenChange !== undefined,
    );

    const frames: ScreenFrame[] = await page.evaluate(async (screenMs) => {
      const transition = (window as unknown as { __screenChange: ViewTransition }).__screenChange;
      await transition.ready;
      const animations = document
        .getAnimations()
        .filter((animation) =>
          ((animation.effect as KeyframeEffect | null)?.pseudoElement ?? "").startsWith(
            "::view-transition",
          ),
        );
      for (const animation of animations) animation.pause();
      const read = (at: number) => {
        for (const animation of animations) animation.currentTime = at;
        const old = getComputedStyle(document.documentElement, "::view-transition-old(root)");
        const neu = getComputedStyle(document.documentElement, "::view-transition-new(root)");
        const matrix = neu.transform === "none" ? new DOMMatrix() : new DOMMatrix(neu.transform);
        return {
          at,
          oldOpacity: Number(old.opacity),
          newOpacity: Number(neu.opacity),
          oldTransform: old.transform,
          newX: matrix.m41,
          newY: matrix.m42,
        };
      };
      const sampled = [0, 0.25, 0.5, 0.75, 1].map((part) => read(part * screenMs));
      for (const animation of animations) animation.finish();
      return sampled;
    }, SCREEN_MS);

    const [start] = frames;
    const end = frames.at(-1);
    expect(start?.newOpacity, "the new screen starts transparent").toBe(0);
    expect(start?.newY, "the new screen starts 8 px lower").toBeCloseTo(SCREEN_RISE_PX, 3);
    expect(start?.oldOpacity, "the old screen starts opaque").toBe(1);
    expect(end?.newOpacity, "the new screen ends opaque").toBe(1);
    expect(end?.newY, "the new screen ends in place").toBeCloseTo(0, 3);
    expect(end?.oldOpacity, "the old screen ends transparent").toBe(0);
    for (const [index, frame] of frames.entries()) {
      expect(frame.oldTransform, `frame ${index}: the old screen never moves`).toBe("none");
      expect(frame.newX, `frame ${index}: no sideways movement`).toBe(0);
      expect(frame.newY, `frame ${index}: never above its place`).toBeGreaterThanOrEqual(0);
      expect(frame.newY, `frame ${index}: never below the rise`).toBeLessThanOrEqual(
        SCREEN_RISE_PX,
      );
      expect(
        frame.oldOpacity + frame.newOpacity,
        `frame ${index}: the opacities add up to one`,
      ).toBeCloseTo(1, 3);
      const previous = frames[index - 1];
      if (previous !== undefined) {
        expect(frame.newY, `frame ${index}: the new screen only rises`).toBeLessThanOrEqual(
          previous.newY,
        );
      }
    }
    await expect(page.locator(".page[data-screen='hunt']")).toBeVisible();
  });

  test(`55.3 the Appearance of 400 ms runs once on load, not after a Step change and not after leaving the Landing and coming back, and runs again after a reload (${viewport.name})`, async ({
    page,
  }) => {
    await prepare(page, viewport, "no-preference");
    await openLanding(page);
    await expect.poll(() => startsNamed(page, "creature-appear")).toHaveLength(1);
    const [duration] = await startsNamed(page, "creature-appear");
    expect(motionMismatch(duration ?? Number.NaN, APPEAR_MS)).toBeUndefined();
    await expect.poll(() => snapshot(page).then((s) => s.all.length)).toBe(0);

    await press(page, "1 · Broken");
    await press(page, "main");
    await untilSettled(page, "after the Wake");
    await page.waitForTimeout(300);
    expect(await startsNamed(page, "creature-appear"), "after a Step change").toHaveLength(1);

    await activate(page, "#/plain");
    await untilFinished(page);
    await activate(page, "#/");
    await untilFinished(page);
    await expect(page.locator(".replay__plate svg")).toBeVisible();
    await page.waitForTimeout(600);
    expect(await startsNamed(page, "creature-appear"), "after coming back").toHaveLength(1);
    expect((await snapshot(page)).all, "no animation on the plate after coming back").toEqual([]);

    await page.reload();
    await expect(page.locator(".replay__plate svg")).toBeVisible();
    await expect.poll(() => startsNamed(page, "creature-appear")).toHaveLength(1);
    const [again] = await startsNamed(page, "creature-appear");
    expect(motionMismatch(again ?? Number.NaN, APPEAR_MS), "after a reload").toBeUndefined();
  });

  test(`55.4 the Wake and the Decay hold two drawings of 540 ms with the Outgoing one aria-hidden and one drawing after, equal to the same Step under reduced motion (${viewport.name})`, async ({
    page,
    browser,
  }) => {
    await prepare(page, viewport, "no-preference");
    await openLanding(page);
    await untilSettled(page, "after the Appearance");

    const toBroken = await press(page, "1 · Broken");
    expect(motionMismatch(toBroken.svgCount, 1), "back to Broken").toBeUndefined();

    const wake = await press(page, "main");
    expect(motionMismatch(wake.svgCount, 2), "Wake: drawings").toBeUndefined();
    expect(motionMismatch(wake.hiddenSvgCount, 1), "Wake: aria-hidden drawings").toBeUndefined();
    expect(motionMismatch(wake.outgoingCount, 1), "Wake: Outgoing wrappers").toBeUndefined();
    const wakeIn = wake.incoming.find((animation) => animation.name === "wake-in");
    expect(wakeIn, "Wake: the Incoming drawing fades in").toBeDefined();
    expect(
      motionMismatch(wakeIn?.duration ?? Number.NaN, STEP_MS),
      "Wake: Incoming",
    ).toBeUndefined();
    expect(
      motionMismatch(Math.max(...wake.all.map((a) => a.endTime)), STEP_MS),
      "Wake: end of the last animation",
    ).toBeUndefined();
    const afterWake = await untilSettled(page, "after the Wake");
    expect(motionMismatch(afterWake.svgCount, 1), "after the Wake").toBeUndefined();
    const unnoticed = await plateSvgHtml(page);

    const decay = await press(page, "main");
    expect(motionMismatch(decay.svgCount, 2), "Decay: drawings").toBeUndefined();
    expect(motionMismatch(decay.hiddenSvgCount, 1), "Decay: aria-hidden drawings").toBeUndefined();
    expect(motionMismatch(decay.outgoingCount, 1), "Decay: Outgoing wrappers").toBeUndefined();
    const decayIn = decay.incoming.find((animation) => animation.name === "decay-in");
    expect(decayIn, "Decay: the Incoming drawing fades in").toBeDefined();
    expect(
      motionMismatch(decayIn?.duration ?? Number.NaN, STEP_MS),
      "Decay: Incoming",
    ).toBeUndefined();
    expect(
      motionMismatch(Math.max(...decay.all.map((a) => a.endTime)), STEP_MS),
      "Decay: end of the last animation",
    ).toBeUndefined();
    const afterDecay = await untilSettled(page, "after the Decay");
    expect(motionMismatch(afterDecay.svgCount, 1), "after the Decay").toBeUndefined();
    expect(afterDecay.outgoingCount, "no Outgoing wrapper after the Decay").toBe(0);
    const caught = await plateSvgHtml(page);

    const context = await browser.newContext({ reducedMotion: "reduce", viewport });
    try {
      const calm = await context.newPage();
      await calm.addInitScript(installMotionProbe);
      await openLanding(calm);
      await press(calm, "1 · Broken");
      const calmWake = await press(calm, "main");
      expect(motionMismatch(calmWake.svgCount, 1), "reduced Wake").toBeUndefined();
      expect(await plateSvgHtml(calm), "Unnoticed equals the one under reduced motion").toBe(
        unnoticed,
      );
      const calmDecay = await press(calm, "main");
      expect(motionMismatch(calmDecay.svgCount, 1), "reduced Decay").toBeUndefined();
      expect(await plateSvgHtml(calm), "Caught equals the one under reduced motion").toBe(caught);
    } finally {
      await context.close();
    }
  });

  test(`55.5 a backward change and a jump leave one svg at once (${viewport.name})`, async ({
    page,
  }) => {
    await prepare(page, viewport, "no-preference");
    await openLanding(page);
    await untilSettled(page, "after the Appearance");

    await press(page, "main");
    await untilSettled(page, "after the Decay");
    const replay = await press(page, "main");
    expect(motionMismatch(replay.svgCount, 1), "Caught to Broken").toBeUndefined();
    expect(replay.all, "Caught to Broken moves nothing").toEqual([]);

    const jump = await press(page, "3 · Caught");
    expect(motionMismatch(jump.svgCount, 1), "Broken to Caught").toBeUndefined();
    expect(jump.all, "Broken to Caught moves nothing").toEqual([]);

    const earlier = await press(page, "2 · Unnoticed");
    expect(motionMismatch(earlier.svgCount, 1), "Caught to Unnoticed").toBeUndefined();
    expect(earlier.all, "Caught to Unnoticed moves nothing").toEqual([]);

    const toBroken = await press(page, "1 · Broken");
    expect(motionMismatch(toBroken.svgCount, 1), "Unnoticed to Broken").toBeUndefined();
    expect(toBroken.all, "Unnoticed to Broken moves nothing").toEqual([]);
  });

  test(`55.6 the plate box and the width and height of each svg do not change at any frame of the Appearance, the Wake and the Decay (${viewport.name})`, async ({
    page,
  }) => {
    await prepare(page, viewport, "no-preference");
    await openLanding(page);
    await page.waitForFunction(() => performance.now() > 1100);
    const loaded = await page.evaluate(() => (window as unknown as ProbeWindow).__motion.frames);
    const appear = loaded.filter((frame) => frame.animating);
    expect(appear.length, "frames sampled during the Appearance").toBeGreaterThan(2);
    const settledFrame = [...loaded].reverse().find((frame) => frame.plate !== null);
    expect(settledFrame, "a frame with the plate").toBeDefined();
    const size = settledFrame?.svgs[0];
    for (const [index, frame] of appear.entries()) {
      expect(frame.plate, `Appearance frame ${index}: plate box`).toEqual(appear[0]?.plate);
      expect(frame.inner, `Appearance frame ${index}: inner frame`).toEqual(appear[0]?.inner);
      expect(frame.svgs, `Appearance frame ${index}: svg sizes`).toEqual([size]);
    }
    expect(appear[0]?.plate?.width).toBe(settledFrame?.plate?.width);
    expect(appear[0]?.plate?.height).toBe(settledFrame?.plate?.height);

    const checkSteps = (label: string, run: { base: Frame; frames: Frame[] }, drawings: number) => {
      const baseSize = run.base.svgs[0];
      expect(baseSize?.width, `${label}: square drawing`).toBe(baseSize?.height);
      expect(run.frames.length, `${label}: frames sampled`).toBeGreaterThan(10);
      for (const [index, frame] of run.frames.entries()) {
        expect(frame.plate, `${label} frame ${index}: plate box`).toEqual(run.base.plate);
        expect(frame.inner, `${label} frame ${index}: inner frame`).toEqual(run.base.inner);
        for (const drawn of frame.svgs) {
          expect(drawn, `${label} frame ${index}: svg size`).toEqual(baseSize);
        }
      }
      expect(
        Math.max(...run.frames.map((frame) => frame.svgs.length)),
        `${label}: most drawings in one frame`,
      ).toBe(drawings);
    };

    await press(page, "1 · Broken");
    const wake = await page.evaluate(() =>
      (window as unknown as ProbeWindow).__motion.pressAndSample("main", 700),
    );
    checkSteps("Wake", wake, 2);
    const decay = await page.evaluate(() =>
      (window as unknown as ProbeWindow).__motion.pressAndSample("main", 700),
    );
    checkSteps("Decay", decay, 2);
  });

  test(`55.7 under reduced motion no transition is recorded, getAnimations is empty and the route and the Step change at once (${viewport.name})`, async ({
    page,
  }) => {
    await prepare(page, viewport, "reduce");
    await page.goto("/#/");
    await expect(page.locator(".replay__plate svg")).toBeVisible();
    expect(
      await page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches),
      "reduced motion is emulated",
    ).toBe(true);
    await page.waitForTimeout(600);
    expect(await startsNamed(page, "creature-appear"), "no Appearance").toEqual([]);
    expect(
      await page.evaluate(() => document.getAnimations().length),
      "getAnimations after load",
    ).toBe(0);

    await press(page, "1 · Broken");
    const wake = await press(page, "main");
    expect(motionMismatch(wake.svgCount, 1), "Wake at once").toBeUndefined();
    expect(wake.all, "no Wake animation").toEqual([]);
    const decay = await press(page, "main");
    expect(motionMismatch(decay.svgCount, 1), "Decay at once").toBeUndefined();
    expect(decay.all, "no Decay animation").toEqual([]);
    expect(await startsNamed(page, "wake-in"), "no wake-in start").toEqual([]);
    expect(await startsNamed(page, "decay-in"), "no decay-in start").toEqual([]);

    const plain = await activate(page, "#/plain");
    expect(plain.called, "no transition for the route change").toBe(false);
    expect(plain.hash).toBe("#/plain");
    expect(plain.headingChangedAfter, "the heading changed").toBeGreaterThanOrEqual(0);
    expect(plain.headingChangedAfter, "the heading changed before a fade could end").toBeLessThan(
      SCREEN_MS,
    );
    expect(plain.documentAnimations, "getAnimations after the route change").toBe(0);
    const home = await activate(page, "#/");
    expect(home.called).toBe(false);
    expect(home.documentAnimations).toBe(0);
    expect(
      await page.evaluate(() => (window as unknown as ProbeWindow).__motion.calls.length),
      "calls of startViewTransition",
    ).toBe(0);
    expect(await offendersNow(page), "computed transition and animation").toEqual([]);
  });

  test(`55.8 the computed transition-duration and animation-name of the elements of the Verdict, Autopsy, History and Plain view hold while a Screen transition runs and after it (${viewport.name})`, async ({
    page,
  }) => {
    await prepare(page, viewport, "no-preference");
    await openVerdict(page);
    const targets = [
      ["History", "#/hunt"],
      ["Plain view", "#/plain"],
      ["Autopsy", mutantRoutes[0] ?? ""],
      ["Verdict", "#/verdict"],
    ] as const;
    for (const [name, href] of targets) {
      const during = await activate(page, href);
      expect(during.called, `${name}: a Screen transition runs`).toBe(true);
      expect(during.running, `${name}: the Screen transition is still running`).toBe(true);
      expect(during.offenders, `${name}: while the Screen transition runs`).toEqual([]);
      await untilFinished(page);
      expect(await offendersNow(page), `${name}: after the Screen transition`).toEqual([]);
    }
  });
}
