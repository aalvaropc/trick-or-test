import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Species } from "trick-or-test/report";
import { describe, expect, it } from "vitest";
import { LEGEND_TEXT } from "../../src/bestiary/counts.js";

const steeringPath = resolve(__dirname, "../../../../.kiro/steering/bestiary.md");

/** The rows of the Species table of bestiary.md, as [species, body]. */
function steeringBodies(): Array<[string, string]> {
  const lines = readFileSync(steeringPath, "utf8").split("\n");
  const start = lines.findIndex((l) => l.startsWith("| Species") && l.includes("Body"));
  const header = (lines[start] ?? "").split(/(?<!\\)\|/).map((c) => c.trim());
  const bodyColumn = header.indexOf("Body");
  const rows: Array<[string, string]> = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith("|")) break;
    const cells = line.split(/(?<!\\)\|/).map((c) => c.trim());
    rows.push([cells[1] ?? "", cells[bodyColumn] ?? ""]);
  }
  return rows;
}

const SEVEN: readonly Species[] = [
  "Borderling",
  "Miscount",
  "Two-Face",
  "Hollow",
  "Impostor",
  "Oathbreaker",
  "Unclassified",
];

describe("the body texts of the species", () => {
  it("62.5 the four bodies describe the drawings of today", () => {
    expect(LEGEND_TEXT.Borderling.body).toBe(
      "A crab, wide and low on a dashed line, one claw across it",
    );
    expect(LEGEND_TEXT.Miscount.body).toBe("A rising chain of five beads, one eye larger");
    expect(LEGEND_TEXT.Impostor.body).toBe("A disc on two legs with a dashed twin behind it");
    expect(LEGEND_TEXT.Unclassified.body).toBe("An egg cracked open");
  });

  it("62.5 the table of bestiary.md has one Body cell for each of the seven species", () => {
    expect(steeringBodies().map(([species]) => species)).toEqual(SEVEN);
  });

  it("62.5 the body of each species in counts.ts equals the Body column of bestiary.md", () => {
    const steering = new Map(steeringBodies());
    for (const species of SEVEN) {
      expect(LEGEND_TEXT[species].body, species).toBe(steering.get(species));
    }
  });

  it("62.5 the parser reads the Body column and not a neighbour", () => {
    const steering = new Map(steeringBodies());
    expect(steering.get("Oathbreaker")).toBe("Carries a torn scroll");
    expect(steering.get("Two-Face")).toBe("Two faces looking opposite ways");
  });
});
