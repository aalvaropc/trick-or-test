import type { SealEntry } from "../../bestiary/coverage.js";
import { requirementNumber } from "./autopsy-breadcrumb.js";
import type { AutopsySubject } from "./autopsy-headline.js";

export type PromiseView = { id: string; line: string; criterionText: string };

/** 23.6; undefined when the Bug is not planted or the coverage entry has no text. */
export function buildPromiseView(
  subject: AutopsySubject,
  coverage: SealEntry | undefined,
  requirementTitle: string | undefined,
): PromiseView | undefined {
  if (subject.kind !== "planted") return undefined;
  const text = coverage?.text;
  if (text === undefined || text === "") return undefined;
  const id = subject.criterionId;
  const requirement = `Requirement ${requirementNumber(id)}`;
  const line =
    requirementTitle === undefined
      ? `${id} · ${requirement}`
      : `${id} · ${requirement}, ${requirementTitle}`;
  return { id, line, criterionText: text };
}
