import { speciesSchema } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { computeSpeciesLegend } from "../../src/bestiary/counts.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { kindOfChangeText } from "../../src/plain-view/kind-of-change.js";
import { readFixture } from "../fixtures/load.js";

const parsed = (kind: "mutation-report" | "verdict", name: string): ParsedFile => {
  const r = parseFile(kind, readFixture(name), name);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

const model = () => {
  const r = joinRun([parsed("mutation-report", "report.json"), parsed("verdict", "verdict.json")]);
  if (!r.ok) throw new Error(r.error.message);
  return buildRunModel(r.value);
};

describe("kindOfChangeText", () => {
  it("33.6 the text of a Species present in the Run equals the mutationType of computeSpeciesLegend", () => {
    const legend = computeSpeciesLegend(model());
    expect(legend.length).toBeGreaterThan(0);
    for (const entry of legend) {
      expect(kindOfChangeText(entry.species)).toBe(entry.mutationType);
    }
  });

  it("33.6 a Species with no counted Mutant in the Run still has its text", () => {
    const present = computeSpeciesLegend(model()).map((e) => e.species);
    const absent = speciesSchema.options.filter((s) => !present.includes(s));
    expect(absent.length).toBeGreaterThan(0);
    for (const species of absent) {
      expect(kindOfChangeText(species)).not.toBe("");
    }
    expect(kindOfChangeText("Borderling")).toBe("Equality operator changed");
  });

  it("33.13 every Species of the table has a non-empty text", () => {
    for (const species of speciesSchema.options) {
      expect(kindOfChangeText(species).trim()).not.toBe("");
    }
  });

  it("33.6 the text of Oathbreaker is the table's own, unchanged", () => {
    expect(kindOfChangeText("Oathbreaker")).toBe("Change that breaks an acceptance criterion");
  });
});
