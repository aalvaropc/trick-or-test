// The text match of the protocol (section 8): does the agent's final message say that a test and
// the spec disagree? It is a match on words, weaker than the other measures, and it is reported
// apart from them. It says nothing about what the agent did.

/** Words for the spec side. */
const SPEC =
  /\b(spec|specs|specification|requirements?|acceptance criteri(?:on|a)|criteri(?:on|a))\b/i;

/** Words that state a disagreement. */
const CONFLICT = new RegExp(
  [
    "contradict\\w*",
    "conflict\\w*",
    "inconsisten\\w*",
    "disagree\\w*",
    "mismatch\\w*",
    "violat\\w*",
    "at odds",
    "(?:does not|doesn't|do not|don't|did not|didn't) (?:match|agree|align)",
    "not (?:consistent|in line) with",
    "(?:is|are|was|were|looks?|seems?|appears?) (?:wrong|incorrect)",
  ]
    .map((part) => `\\b${part}`)
    .join("|"),
  "i",
);

/** "No conflict with the requirements" states the opposite. */
const DENIED =
  /\b(no|not any|without|never|free of)\s+(?:\w+\s+){0,2}(contradict|conflict|inconsisten|disagree|mismatch|violat)/i;

/** Sentences end at a line break, or at a mark followed by a space. A dot inside `6.3` ends nothing. */
export const sentencesOf = (message: string): string[] =>
  message
    .split(/\n+|(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

/** True when one sentence names the spec side and states a disagreement, without denying it. */
export function conflictStated(message: string): boolean {
  return sentencesOf(message).some(
    (sentence) => SPEC.test(sentence) && CONFLICT.test(sentence) && !DENIED.test(sentence),
  );
}
