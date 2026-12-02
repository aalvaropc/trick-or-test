const MAX_NAMED_IDS = 5;

/** Run 1's sentence, or undefined when M is 0 (31.6). */
export const firstRunSentence = (newlyKilledCount: number): string | undefined =>
  newlyKilledCount >= 1 ? `${newlyKilledCount} caught in this first run` : undefined;

/** Run N (N >= 2)'s sentence: "Since run P: M bugs newly caught." (31.7). */
export const sinceRunSentence = (runNumber: number, newlyKilledCount: number): string => {
  const caught =
    newlyKilledCount === 0
      ? "no bug newly caught"
      : newlyKilledCount === 1
        ? "1 bug newly caught"
        : `${newlyKilledCount} bugs newly caught`;
  return `Since run ${runNumber - 1}: ${caught}.`;
};

/**
 * The Newly guarded sentence (31.7): the ids unguarded in the previous Record and guarded in
 * this one, in this Record's order, at most five named, "and R more" past that. Undefined when
 * no id qualifies or either list is missing.
 */
export const newlyGuardedSentence = (
  previous: readonly { criterion: string; status: string }[] | undefined,
  current: readonly { criterion: string; status: string }[] | undefined,
): string | undefined => {
  if (previous === undefined || current === undefined) return undefined;
  const wasUnguarded = new Set(
    previous.filter((entry) => entry.status === "unguarded").map((entry) => entry.criterion),
  );
  const ids = current
    .filter((entry) => entry.status === "guarded" && wasUnguarded.has(entry.criterion))
    .map((entry) => entry.criterion);
  if (ids.length === 0) return undefined;
  const named = ids.slice(0, MAX_NAMED_IDS);
  const rest = ids.length - named.length;
  if (rest > 0) return `Promises ${named.join(", ")} and ${rest} more newly guarded.`;
  if (named.length === 1) return `Promise ${named[0]} newly guarded.`;
  return `Promises ${named.slice(0, -1).join(", ")} and ${named[named.length - 1]} newly guarded.`;
};
