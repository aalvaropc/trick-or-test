import type { AutopsySubject } from "./autopsy-headline.js";

export type BreadcrumbItem =
  | { kind: "link"; label: string; href: string }
  | { kind: "text"; label: string }
  | { kind: "id"; id: string };

/** The part of a criterion id before the first dot. */
export function requirementNumber(criterionId: string): string {
  const dot = criterionId.indexOf(".");
  return dot === -1 ? criterionId : criterionId.slice(0, dot);
}

/** 22.3, 22.4: the last item alone carries the id of the Bug as its whole text. */
export function autopsyBreadcrumb(
  subject: AutopsySubject | undefined,
  requirementTitle: string | undefined,
  mutantId: string,
): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [{ kind: "link", label: "Verdict", href: "#/verdict" }];
  if (subject?.kind === "planted" && requirementTitle !== undefined) {
    items.push({
      kind: "text",
      label: `Requirement ${requirementNumber(subject.criterionId)}, ${requirementTitle}`,
    });
  }
  items.push({ kind: "id", id: mutantId });
  return items;
}
