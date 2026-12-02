import { describe, expect, it } from "vitest";
import type { Mutant } from "../../../src/loader/run-model.js";
import {
  buildStrayCountSentence,
  sameLineStrays,
} from "../../../src/screens/specimen/same-line-strays.js";

type Options = Partial<
  Pick<Mutant, "file" | "requirement" | "state" | "replacement" | "original">
> & {
  line?: number;
  endLine?: number;
  column?: number;
  endColumn?: number;
};

function mutant(id: string, o: Options = {}): Mutant {
  const line = o.line ?? 8;
  return {
    id,
    file: o.file ?? "src/a.ts",
    location: {
      start: { line, column: o.column ?? 9 },
      end: { line: o.endLine ?? line, column: o.endColumn ?? 11 },
    },
    mutatorName: "EqualityOperator",
    reportStatus: "Survived",
    statusReason: undefined,
    original: o.original,
    replacement: o.replacement,
    requirement: o.requirement,
    verdictEntry: undefined,
    species: "Borderling",
    state: o.state ?? "survivor",
  };
}

const planted = { kind: "planted", criterionId: "4.3" } as const;
const source = "x\n".repeat(7) + "  if (a >= b) {\nend";

describe("sameLineStrays", () => {
  it("24.9 N counts the counted strays that start and end on the line of the bug in its file", () => {
    const mutants = [
      mutant("a", { state: "killed" }),
      mutant("b", { state: "in-the-dark" }),
      mutant("c", { state: "survivor" }),
      mutant("other-line", { line: 9 }),
      mutant("other-file", { file: "src/b.ts" }),
      mutant("longer", { endLine: 9 }),
    ];
    expect(sameLineStrays(planted, "src/a.ts", 8, 8, mutants, source)).toHaveLength(3);
  });

  it("24.9 the sentence reads no change, 1 change and N changes", () => {
    expect(buildStrayCountSentence(0)).toBe("StrykerJS made no change on this line in this run.");
    expect(buildStrayCountSentence(1)).toBe("StrykerJS made 1 change on this line in this run.");
    expect(buildStrayCountSentence(4)).toBe("StrykerJS made 4 changes on this line in this run.");
  });

  it("24.9 the rows follow the order of the Mutation_Report", () => {
    const mutants = [mutant("z"), mutant("a"), mutant("m")];
    const hrefs = sameLineStrays(planted, "src/a.ts", 8, 8, mutants, source).map((r) => r.href);
    expect(hrefs).toEqual(["#/mutant/z", "#/mutant/a", "#/mutant/m"]);
  });

  it("24.9 an other bug and a Run with no counted stray give no rows", () => {
    const mutants = [mutant("a")];
    expect(
      sameLineStrays(
        { kind: "other", file: "src/a.ts", line: 8 },
        "src/a.ts",
        8,
        8,
        mutants,
        source,
      ),
    ).toEqual([]);
    expect(sameLineStrays(planted, "src/a.ts", 8, 8, [], source)).toEqual([]);
  });

  it("24.10 a row holds the changed line, <Species> · <State label> and the address built by mutantHash", () => {
    const [row] = sameLineStrays(
      planted,
      "src/a.ts",
      8,
      8,
      [mutant("id with/slash", { state: "in-the-dark", replacement: ">", original: ">=" })],
      source,
    );
    expect(row?.line.text).toBe("  if (a > b) {");
    expect(row?.line.parts?.find((p) => p.kind === "removed")?.text).toBe("=");
    expect(`${row?.species} · ${row?.stateLabel}`).toBe("Borderling · no test runs this code");
    expect(row?.href).toBe("#/mutant/id%20with%2Fslash");
  });

  it("24.10 a row with no source shows the replacement alone and one with neither shows no text", () => {
    const rows = sameLineStrays(
      planted,
      "src/a.ts",
      8,
      8,
      [mutant("a", { replacement: ">" }), mutant("b")],
      undefined,
    );
    expect(rows.map((r) => r.line.text)).toEqual([">", ""]);
  });

  it("24.11 a ghost, a not-counted mutant and a planted bug are never rows", () => {
    const mutants = [
      mutant("ghost", { state: "ghost" }),
      mutant("nc", { state: "not-counted" }),
      mutant("bug", { requirement: "4.3" as Mutant["requirement"] }),
      mutant("stray"),
    ];
    const rows = sameLineStrays(planted, "src/a.ts", 8, 8, mutants, source);
    expect(rows.map((r) => r.href)).toEqual(["#/mutant/stray"]);
  });
});
