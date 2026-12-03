// Finds a mutant of the Mutation_Report by its id (mcp-server spec). Pure: no `node:` import.
import type { MutationTestingReport, ReportMutant } from "./report.js";

export interface ReportEntry {
  /** The file key of the Mutation_Report, relative to the project root. */
  readonly file: string;
  readonly source: string;
  readonly mutant: ReportMutant;
}

/** Every mutant of the report by id. The first entry wins when an id appears twice. */
export const indexReportMutants = (
  report: MutationTestingReport | undefined,
): ReadonlyMap<string, ReportEntry> => {
  const index = new Map<string, ReportEntry>();
  if (report === undefined) return index;
  for (const [file, entry] of Object.entries(report.files)) {
    for (const mutant of entry.mutants) {
      if (!index.has(mutant.id)) index.set(mutant.id, { file, source: entry.source, mutant });
    }
  }
  return index;
};
