export type AutopsyBugState = "survivor" | "killed" | "in-the-dark" | "ghost" | "not-counted";

export type AutopsySubject =
  | { kind: "planted"; criterionId: string }
  | { kind: "other"; file: string; line: number };

/** The text of the `<h1>` when the id names no Bug or no Run is open (22.7, 22.8). */
export const BUG_NOT_FOUND = "Bug not found.";

function stateSentence(state: AutopsyBugState, killingCount: number, timedOut: boolean): string {
  switch (state) {
    case "survivor":
      return "No test failed.";
    case "killed":
      if (killingCount === 1) return "1 test failed.";
      if (killingCount >= 2) return `${killingCount} tests failed.`;
      return timedOut ? "The suite timed out." : "Tests failed, but no name was recorded.";
    case "in-the-dark":
      return "No test runs this code.";
    case "ghost":
    case "not-counted":
      return "It is not counted.";
  }
}

/** The `<h1>` text of the Autopsy_Screen (22.5, 22.6, 22.10): one string, one space between sentences. */
export function autopsyHeadline(
  subject: AutopsySubject,
  state: AutopsyBugState,
  killingCount: number,
  timedOut: boolean,
): string {
  const first =
    subject.kind === "planted"
      ? `Promise ${subject.criterionId} was broken.`
      : `Line ${subject.line} of ${subject.file} was changed.`;
  return `${first} ${stateSentence(state, killingCount, timedOut)}`;
}
