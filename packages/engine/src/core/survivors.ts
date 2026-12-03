// The Survivor_Rows of `list_survivors` (mcp-server Requirement 11). Pure: no `node:` import.
import { cutText } from "./cut-text.js";
import type { MutationTestingReport } from "./report.js";
import { indexReportMutants } from "./report-index.js";
import { isSpecMutantId } from "./run-scope.js";
import type { Verdict } from "./types.js";

export type SurvivorKind = "promise" | "mechanical";

export interface PromiseRow {
  readonly id: string;
  readonly criterion: string;
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

export interface MechanicalRow {
  readonly id: string;
  readonly species: string;
  readonly file: string;
  readonly line: number;
  readonly replacement: string;
}

export const ROW_TEXT_MAX = 100;
export const ROW_REPLACEMENT_MAX = 60;
/** 60 tokens of 4 characters: the largest JSON text of one row. */
export const ROW_CHARACTERS_MAX = 240;

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Cuts the free text of a row (at most `max` characters) further, when needed, so that the JSON
 * text of the whole row stays within ROW_CHARACTERS_MAX.
 */
const fitText = (build: (text: string) => object, text: string, max: number): string => {
  let cut = cutText(text, max);
  while (JSON.stringify(build(cut)).length > ROW_CHARACTERS_MAX && cut.length > 0) {
    cut = cut.length <= 1 ? "" : cutText(text, cut.length - 1);
  }
  return cut;
};

/** The survivors of one kind, as short rows in a fixed order. */
export function survivorRows(
  verdict: Verdict,
  report: MutationTestingReport | undefined,
  kind: "promise",
): PromiseRow[];
export function survivorRows(
  verdict: Verdict,
  report: MutationTestingReport | undefined,
  kind: "mechanical",
): MechanicalRow[];
export function survivorRows(
  verdict: Verdict,
  report: MutationTestingReport | undefined,
  kind: SurvivorKind,
): PromiseRow[] | MechanicalRow[];
export function survivorRows(
  verdict: Verdict,
  report: MutationTestingReport | undefined,
  kind: SurvivorKind,
): PromiseRow[] | MechanicalRow[] {
  const index = indexReportMutants(report);
  const where = (id: string): { file: string; line: number } => {
    const entry = index.get(id);
    return entry === undefined
      ? { file: "", line: 0 }
      : { file: entry.file, line: entry.mutant.location.start.line };
  };
  const survivors = verdict.mutants.filter(
    (m) => m.status === "Survived" && isSpecMutantId(m.id) === (kind === "promise"),
  );

  if (kind === "promise") {
    const position = new Map(verdict.coverage.map((c, i) => [c.criterion as string, i]));
    const textOf = new Map(verdict.coverage.map((c) => [c.criterion as string, c.text ?? ""]));
    const at = (criterion: string): number => position.get(criterion) ?? Number.MAX_SAFE_INTEGER;
    return survivors
      .map((m) => {
        const criterion = m.requirement ?? "";
        const head = { id: m.id as string, criterion, ...where(m.id) };
        const text = fitText(
          (t) => ({ ...head, text: t }),
          textOf.get(criterion) ?? "",
          ROW_TEXT_MAX,
        );
        return { ...head, text };
      })
      .sort((a, b) => at(a.criterion) - at(b.criterion) || byText(a.id, b.id));
  }

  return survivors
    .map((m) => {
      const head = { id: m.id as string, species: m.species as string, ...where(m.id) };
      const replacement = fitText(
        (r) => ({ ...head, replacement: r }),
        index.get(m.id)?.mutant.replacement ?? "",
        ROW_REPLACEMENT_MAX,
      );
      return { ...head, replacement };
    })
    .sort((a, b) => byText(a.file, b.file) || a.line - b.line || byText(a.id, b.id));
}
