import type { Verdict } from "trick-or-test/report";

/** Which demo run is open. Task 19.1 names this type `RunOrigin`. */
type Origin = "before" | "after";

const SENTENCE =
  "A guarded promise means its planted bug was caught. It does not prove the promise.";

export function footLines(verdict: Verdict | undefined): {
  sentence: string | undefined;
  tools: string | undefined;
} {
  if (verdict === undefined) return { sentence: undefined, tools: undefined };
  const meta = verdict.metadata as Partial<Record<string, unknown>> | undefined;
  const parts: string[] = [];
  const versions: [string, string][] = [
    ["engine", "engineVersion"],
    ["stryker", "strykerVersion"],
    ["vitest", "vitestVersion"],
    ["typescript", "typescriptVersion"],
    ["node", "nodeVersion"],
  ];
  for (const [label, key] of versions) {
    const value = meta?.[key];
    if (typeof value === "string" && value.trim() !== "") parts.push(`${label} ${value}`);
  }
  const seed = meta?.["seed"];
  if (typeof seed === "number") parts.push(`seed ${seed}`);
  return {
    sentence: verdict.coverage.length >= 1 ? SENTENCE : undefined,
    tools: parts.length === 0 ? undefined : parts.join(" · "),
  };
}

export function runFileLinks(
  origin: Origin,
  hasVerdict: boolean,
  historyLength: number,
  base: string,
): { label: string; href: string }[] {
  const root = base.endsWith("/") ? base : `${base}/`;
  const names = [
    ...(hasVerdict ? ["verdict.json"] : []),
    "mutation-report.json",
    ...(historyLength >= 1 ? ["history.jsonl"] : []),
  ];
  return names.map((label) => ({ label, href: `${root}demo/${origin}/${label}` }));
}
