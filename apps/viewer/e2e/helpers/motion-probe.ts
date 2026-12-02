/** A rectangle read with getBoundingClientRect. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One frame of the plate, read inside the page. */
export interface Frame {
  /** True while an Appearance animation runs on a Drawing of the plate. */
  animating: boolean;
  plate: Box | null;
  inner: Box | null;
  svgs: { width: number; height: number }[];
}

export interface Fade {
  pseudo: string;
  duration: number;
}

/** One call of `document.startViewTransition`, with the fades read once it was ready. */
export interface ViewTransitionRecord {
  ready: boolean;
  finished: boolean;
  fades: Fade[];
  done: Promise<void>;
}

export interface AnimationStart {
  name: string;
  duration: number;
  tag: string;
}

export interface PlateAnimation {
  name: string;
  duration: number;
  endTime: number;
}

export interface PlateSnapshot {
  svgCount: number;
  /** How many svg sit inside an element with aria-hidden="true". */
  hiddenSvgCount: number;
  outgoingCount: number;
  /** Animations on the Incoming drawing (the direct child of the plate frame). */
  incoming: PlateAnimation[];
  /** Every unfinished animation on the plate frame and below it. */
  all: PlateAnimation[];
}

export interface ActivateResult {
  called: boolean;
  fades: Fade[];
  /** True when the Screen transition had not finished when the offenders were read. */
  running: boolean;
  /** Elements whose computed transition duration or animation name is not 0s or none. */
  offenders: string[];
  callCount: number;
  documentAnimations: number;
  hash: string;
  /** Milliseconds until the page heading changed, or -1 when it did not. */
  headingChangedAfter: number;
}

export interface SampleRun {
  base: Frame;
  frames: Frame[];
  atClick: PlateSnapshot;
}

export interface MotionProbe {
  calls: ViewTransitionRecord[];
  starts: AnimationStart[];
  /** Frames sampled with requestAnimationFrame during the first second of the page. */
  frames: Frame[];
  offenders: () => string[];
  snapshot: () => PlateSnapshot;
  activate: (href: string) => Promise<ActivateResult>;
  press: (label: string) => Promise<PlateSnapshot>;
  pressAndSample: (label: string, ms: number) => Promise<SampleRun>;
}

export type ProbeWindow = Window & { __motion: MotionProbe };

/**
 * Installed with `page.addInitScript` before the page loads. It runs in the page, so it uses
 * nothing from this module.
 */
export function installMotionProbe(): void {
  const w = window as unknown as ProbeWindow;
  const calls: ViewTransitionRecord[] = [];
  const starts: AnimationStart[] = [];
  const frames: Frame[] = [];

  const original = (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  if (typeof original === "function") {
    (document as unknown as { startViewTransition: unknown }).startViewTransition = (
      callback?: unknown,
    ): unknown => {
      const transition = original.call(document, callback) as {
        ready: Promise<void>;
        finished: Promise<void>;
      };
      const record: ViewTransitionRecord = {
        ready: false,
        finished: false,
        fades: [],
        done: Promise.resolve(),
      };
      record.done = transition.ready.then(
        () => {
          record.fades = document
            .getAnimations()
            .map((animation) => animation.effect as KeyframeEffect | null)
            .filter(
              (effect): effect is KeyframeEffect =>
                effect !== null && (effect.pseudoElement ?? "").startsWith("::view-transition"),
            )
            .map((effect) => ({
              pseudo: effect.pseudoElement ?? "",
              duration: Number(effect.getComputedTiming().duration),
            }));
          record.ready = true;
        },
        () => {
          record.ready = false;
        },
      );
      transition.finished.then(
        () => {
          record.finished = true;
        },
        () => {
          record.finished = true;
        },
      );
      calls.push(record);
      return transition;
    };
  }

  document.addEventListener(
    "animationstart",
    (event) => {
      const target = event.target as Element | null;
      if (target === null || typeof target.getAnimations !== "function") return;
      const found = target
        .getAnimations()
        .find((animation) => (animation as CSSAnimation).animationName === event.animationName);
      starts.push({
        name: event.animationName,
        duration: Number(found?.effect?.getComputedTiming().duration ?? Number.NaN),
        tag: target.tagName.toLowerCase(),
      });
    },
    true,
  );

  // Rounded to 0.01 px: a running transform reports sizes such as 320.00003.
  const px = (value: number): number => Math.round(value * 100) / 100;
  const box = (element: Element | null): Box | null => {
    if (element === null) return null;
    const rect = element.getBoundingClientRect();
    return { x: px(rect.x), y: px(rect.y), width: px(rect.width), height: px(rect.height) };
  };

  const sample = (): Frame => {
    const plate = document.querySelector(".replay__plate");
    const inner = document.querySelector(".replay__plate-inner");
    const svgs = [...document.querySelectorAll(".replay__plate svg")];
    return {
      animating: svgs.some((svg) =>
        svg
          .getAnimations()
          .some(
            (animation) =>
              (animation as CSSAnimation).animationName === "creature-appear" &&
              animation.playState === "running",
          ),
      ),
      plate: box(plate),
      inner: box(inner),
      svgs: svgs.map((svg) => {
        const rect = svg.getBoundingClientRect();
        return { width: px(rect.width), height: px(rect.height) };
      }),
    };
  };

  const startedAt = performance.now();
  const tick = (): void => {
    frames.push(sample());
    if (performance.now() - startedAt < 1000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const describe = (animation: Animation): PlateAnimation => {
    const timing = animation.effect?.getComputedTiming();
    return {
      name: (animation as CSSAnimation).animationName ?? "",
      duration: Number(timing?.duration ?? Number.NaN),
      endTime: Number(timing?.endTime ?? Number.NaN),
    };
  };

  // A finished animation with fill-mode both stays in getAnimations, so it is left out.
  const unfinished = (element: Element, subtree = false): Animation[] =>
    element.getAnimations({ subtree }).filter((animation) => animation.playState !== "finished");

  const snapshot = (): PlateSnapshot => {
    const inner = document.querySelector(".replay__plate-inner");
    const svgs = inner === null ? [] : [...inner.querySelectorAll("svg")];
    const incomingSvg = document.querySelector(".replay__plate-inner > .creature svg");
    return {
      svgCount: svgs.length,
      hiddenSvgCount: svgs.filter((svg) => svg.closest('[aria-hidden="true"]') !== null).length,
      outgoingCount: document.querySelectorAll(".replay__plate-outgoing").length,
      incoming: incomingSvg === null ? [] : unfinished(incomingSvg).map(describe),
      all: inner === null ? [] : unfinished(inner, true).map(describe),
    };
  };

  const offenders = (): string[] =>
    [...document.querySelectorAll("html, body, body *")]
      .filter((element) => {
        const style = getComputedStyle(element);
        const transitions = style.transitionDuration
          .split(",")
          .some((value) => Number.parseFloat(value) > 0);
        const animations = style.animationName.split(",").some((name) => name.trim() !== "none");
        return transitions || animations;
      })
      .map((element) => {
        const cls = element.getAttribute("class");
        return `${element.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
      });

  const frameOf = (): Promise<void> =>
    new Promise((resolve) => requestAnimationFrame(() => resolve()));

  const activate = async (href: string): Promise<ActivateResult> => {
    const before = calls.length;
    const heading = (): string => document.querySelector("h1")?.textContent ?? "";
    const headingBefore = heading();
    let link = [...document.querySelectorAll("a")].find(
      (anchor) => anchor.getAttribute("href") === href,
    );
    const temporary = link === undefined;
    if (link === undefined) {
      link = document.createElement("a");
      link.setAttribute("href", href);
      document.body.append(link);
    }
    const startedAtMs = performance.now();
    link.click();
    if (temporary) link.remove();
    let headingChangedAfter = -1;
    while (performance.now() - startedAtMs < 300 && calls.length === before) {
      await frameOf();
      if (headingChangedAfter < 0 && heading() !== headingBefore) {
        headingChangedAfter = performance.now() - startedAtMs;
        break;
      }
    }
    const record = calls.length > before ? calls[calls.length - 1] : undefined;
    if (record !== undefined) await record.done;
    return {
      called: record !== undefined,
      fades: record?.fades ?? [],
      running: record !== undefined && !record.finished,
      offenders: offenders(),
      callCount: calls.length,
      documentAnimations: document.getAnimations().length,
      hash: location.hash,
      headingChangedAfter,
    };
  };

  const click = async (label: string): Promise<void> => {
    const button =
      label === "main"
        ? document.querySelector<HTMLElement>(".replay__main")
        : [...document.querySelectorAll<HTMLElement>(".replay__toggle")].find(
            (toggle) => toggle.textContent?.trim() === label,
          );
    if (button === null || button === undefined) throw new Error(`no Replay button "${label}"`);
    button.click();
    await Promise.resolve();
    await Promise.resolve();
  };

  const press = async (label: string): Promise<PlateSnapshot> => {
    await click(label);
    return snapshot();
  };

  const pressAndSample = async (label: string, ms: number): Promise<SampleRun> => {
    const base = sample();
    await click(label);
    const atClick = snapshot();
    const taken: Frame[] = [];
    const startedAtMs = performance.now();
    await new Promise<void>((resolve) => {
      const step = (): void => {
        taken.push(sample());
        if (performance.now() - startedAtMs < ms) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    return { base, frames: taken, atClick };
  };

  w.__motion = { calls, starts, frames, offenders, snapshot, activate, press, pressAndSample };
}
