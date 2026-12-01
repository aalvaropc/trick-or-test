import type { VerdictWitness } from "trick-or-test/report";

export type WitnessRow = { field: string; spec: string; bug: string; differs: boolean };
export type WitnessView =
  | { kind: "table"; rows: WitnessRow[] }
  | { kind: "text"; spec: string; bug: string };

type Obj = Record<string, unknown>;

const isObject = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const has = (o: Obj, key: string): boolean => Object.hasOwn(o, key);

const deepEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((x, i) => deepEqual(x, b[i]))
    );
  }
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return (
    ka.length === kb.length &&
    ka.every((k) => has(b as Obj, k) && deepEqual((a as Obj)[k], (b as Obj)[k]))
  );
};

/** The expected side as the Verdict_File holds it: a value, or an error class name. */
const heldSpec = (w: VerdictWitness): unknown => ("expected" in w ? w.expected : w.expectedError);

/** The mutated side as the Verdict_File holds it, or `undefined` when the witness did not run against the mutant. */
const heldBug = (w: VerdictWitness): { held: unknown } | undefined => {
  const outcome = w.mutatedOutcome;
  if (outcome === undefined) return undefined;
  return { held: outcome.kind === "value" ? outcome.value : outcome };
};

export function witnessView(w: VerdictWitness): WitnessView {
  const spec = heldSpec(w);
  const bug = heldBug(w);
  const tableBug = bug === undefined ? {} : bug.held;
  if (isObject(spec) && isObject(tableBug)) {
    const rows = Object.keys(spec).map((field): WitnessRow => {
      const present = has(tableBug, field);
      return {
        field,
        spec: JSON.stringify(spec[field]),
        bug: present ? JSON.stringify(tableBug[field]) : "",
        differs: !present || !deepEqual(spec[field], tableBug[field]),
      };
    });
    return { kind: "table", rows };
  }
  return {
    kind: "text",
    spec: JSON.stringify(spec) ?? "",
    bug: bug === undefined ? "" : (JSON.stringify(bug.held) ?? ""),
  };
}

export function witnessCall(w: VerdictWitness, exportName: string): string {
  if (w.args.length === 0) return `${exportName}()`;
  const args = w.args
    .map((a) =>
      (JSON.stringify(a, null, 2) ?? "undefined")
        .split("\n")
        .map((line) => `  ${line}`)
        .join("\n"),
    )
    .join(",\n");
  return `${exportName}(\n${args}\n)`;
}
