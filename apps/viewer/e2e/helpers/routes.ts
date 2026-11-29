export const NAMED_MUTANT_ID = "oath-7.4-negative-discount-allowed";

export interface Viewport {
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export const VIEWPORTS: readonly Viewport[] = [
  { name: "375x812", width: 375, height: 812 },
  { name: "1280x800", width: 1280, height: 800 },
];

/** Routes that load their own Run; all others are opened after `#/demo/before`. */
export const SELF_LOADING_ROUTES: readonly string[] = ["#/", "#/demo/before", "#/demo/after"];

interface VerdictMutant {
  readonly id: string;
  readonly status: string;
}

function isVerdictMutant(value: unknown): value is VerdictMutant {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && typeof v.status === "string";
}

function parseMutants(verdictJson: string): VerdictMutant[] {
  const parsed: unknown = JSON.parse(verdictJson);
  const mutants =
    typeof parsed === "object" && parsed !== null
      ? (parsed as { mutants?: unknown }).mutants
      : undefined;
  if (!Array.isArray(mutants) || !mutants.every(isVerdictMutant)) {
    throw new Error("verdict.json: field `mutants` must be a list of { id, status }");
  }
  return mutants;
}

/** The routes of criterion 16.8, with no duplicate. */
export function buildRouteList(verdictJson: string): string[] {
  const mutants = parseMutants(verdictJson);
  const survivor = mutants.find((m) => m.status === "Survived");
  const killed = mutants.find((m) => m.status === "Killed");
  if (survivor === undefined) throw new Error("verdict.json: no surviving mutant");
  if (killed === undefined) throw new Error("verdict.json: no killed mutant");
  const routes = [
    "#/",
    "#/demo/before",
    "#/demo/after",
    "#/verdict",
    "#/hunt",
    "#/plain",
    `#/mutant/${survivor.id}`,
    `#/mutant/${killed.id}`,
    `#/mutant/${NAMED_MUTANT_ID}`,
  ];
  return [...new Set(routes)];
}
