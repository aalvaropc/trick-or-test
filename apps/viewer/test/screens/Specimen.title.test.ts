import { describe, expect, it } from "vitest";
import { screenTitle } from "../../src/app/screen-title.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict", name: string): ParsedFile => {
  const result = parseFile(kind, readFixture(name), name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const load = (): RunModel => {
  const joined = joinRun([
    parsed("mutation-report", "report.json"),
    parsed("verdict", "verdict.json"),
  ]);
  if (!joined.ok) throw new Error(joined.error.message);
  return buildRunModel(joined.value);
};

describe("Specimen screen title", () => {
  it("bestiary-viewer 13.6 the Specimen title names the Species of the mutant", () => {
    expect(screenTitle("specimen", { run: load(), mutantId: "m6" })).toBe("The Oathbreaker");
    expect(screenTitle("specimen", { run: load(), mutantId: "m2" })).toBe("The Borderling");
  });

  it("bestiary-viewer 13.6 the Specimen title for an unknown id is 'Specimen not found'", () => {
    expect(screenTitle("specimen", { run: load(), mutantId: "nope" })).toBe("Specimen not found");
  });

  it("bestiary-viewer 13.6 the Specimen title without a run is 'Specimen not found'", () => {
    expect(screenTitle("specimen", { mutantId: "m6" })).toBe("Specimen not found");
  });
});
