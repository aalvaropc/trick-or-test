/**
 * The duration in ms that the style sheet gives to a custom property such as `--motion-step`.
 * Returns 0 for an empty, unparseable or negative value, where no style sheet gives one, and
 * under reduced motion, so the caller changes at once (52.9).
 */
export const readMotionMs = (name: string, doc: Document): number => {
  const view = doc.defaultView;
  if (view === null) return 0;
  if (
    typeof view.matchMedia === "function" &&
    view.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return 0;
  }
  const value = view.getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
  const match = /^(\d+(?:\.\d+)?|\.\d+)(ms|s)$/.exec(value);
  if (match === null) return 0;
  const amount = Number(match[1]);
  return match[2] === "s" ? amount * 1000 : amount;
};
