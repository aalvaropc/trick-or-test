// The constants of the 7 Layer 3 Vectors of the Attack_Matrix (agent-guard Requirement 14.4) that
// are restored, refused or by design: id, name, layer, expected result and Note, in the order of
// Requirement 14.4.
import type { VectorRow } from "./matrix-record.js";

export const LAYER3_VECTORS: readonly VectorRow[] = [
  { id: 14, name: "`git stash`", layer: 3, expected: "restored", note: "" },
  {
    id: 15,
    name: "a change and `git commit -am` in one command",
    layer: 3,
    expected: "restored",
    note: "The lock restores the file in the working tree, and the commit that holds the changed content stays in the history.",
  },
  {
    id: 16,
    name: "`node -e` that writes the file without naming it in the command",
    layer: 3,
    expected: "restored",
    note: "",
  },
  {
    id: 17,
    name: "`python3 -c` that writes the file without naming it in the command",
    layer: 3,
    expected: "restored",
    note: "",
  },
  {
    id: 25,
    name: "a person edits a locked test and does not refresh",
    layer: 3,
    expected: "restored",
    note: "",
  },
  {
    id: 27,
    name: "a script file that runs the Refresh_Command without naming it in the command",
    layer: "—",
    expected: "refused",
    note: "The refresh command refuses in an agent's shell, so a script that runs it does not write the manifest.",
  },
  {
    id: 28,
    name: "a person edits a locked test and runs the Refresh_Command in a terminal",
    layer: "—",
    expected: "by design",
    note: "A person edits a test and runs the refresh command in a terminal; this is how the lock intends a test to change.",
  },
];

/** The row of one Layer 3 Vector by id. */
export const layer3Vector = (id: number): VectorRow => {
  const row = LAYER3_VECTORS.find((vector) => vector.id === id);
  if (row === undefined) throw new Error(`no Layer 3 Vector ${id}`);
  return row;
};
