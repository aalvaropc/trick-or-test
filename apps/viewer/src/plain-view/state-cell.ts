import type { PlainRow } from "./columns.js";

export type StateCellView =
  | { kind: "plain"; text: string }
  | { kind: "killed-count"; text: string; names: string[] };

/** Derives the Plain view state cell from a row and the names of its killing tests (15.9). Pure. */
export function stateCellView(
  row: PlainRow,
  killingTests: readonly string[] | undefined,
): StateCellView {
  const names = killingTests ?? [];
  if (names.length === 0 || !row.stateLabel.startsWith("killed")) {
    return { kind: "plain", text: row.stateLabel };
  }
  return {
    kind: "killed-count",
    text: `killed by ${names.length} ${names.length === 1 ? "test" : "tests"}`,
    names: [...names],
  };
}
