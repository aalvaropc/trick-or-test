/** The name of the erase keyframes in `styles/motion.css`. */
const ERASE = "erase-to-bones";

type AnimationLike = { animationName?: unknown; finished?: unknown };

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { then?: unknown }).then === "function";

/**
 * erase-on-switch 1.5: resolves when every `erase-to-bones` animation that the style sheet runs
 * under `root` has finished or been cancelled. Resolves at once when none runs or when
 * `getAnimations` does not exist. The duration lives in the style sheet only. Never rejects.
 */
export const whenErased = (root: Element): Promise<void> => {
  const read = (root as { getAnimations?: unknown }).getAnimations;
  if (typeof read !== "function") return Promise.resolve();
  let animations: unknown;
  try {
    animations = read.call(root, { subtree: true });
  } catch {
    return Promise.resolve();
  }
  if (!Array.isArray(animations)) return Promise.resolve();
  const ends = (animations as AnimationLike[])
    .filter((animation) => animation.animationName === ERASE)
    .map((animation) => animation.finished)
    .filter(isThenable)
    .map(
      (finished) =>
        new Promise<void>((resolve) => {
          finished.then(
            () => resolve(),
            () => resolve(),
          );
        }),
    );
  return Promise.all(ends).then(() => undefined);
};
