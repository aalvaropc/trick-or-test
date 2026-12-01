/** The route of one mutant. Kept free of `react` so the pure functions of the Verdict can use it. */
export function mutantHash(mutantId: string): string {
  return `#/mutant/${encodeURIComponent(mutantId)}`;
}
