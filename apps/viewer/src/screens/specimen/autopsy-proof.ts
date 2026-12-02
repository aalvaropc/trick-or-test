import type { VerdictWitness } from "trick-or-test/report";
import {
  witnessView as landingWitnessView,
  type WitnessRow,
  witnessCall,
} from "../landing-witness.js";
import { formatValue } from "./specimen-view.js";

export type ProofInput = { call: string };
export type ProofView =
  | { kind: "table"; input: ProofInput; rows: WitnessRow[] }
  | { kind: "text"; input: ProofInput; spec: string; bug: string | undefined };

type Outcome = NonNullable<VerdictWitness["mutatedOutcome"]>;

function bugText(outcome: Outcome): string {
  switch (outcome.kind) {
    case "value":
      return formatValue(outcome.value);
    case "error":
      return `throws: ${outcome.className}`;
    case "timeout":
      return `timed out: ${outcome.message}`;
    case "no-outcome":
      return `no outcome: ${outcome.message}`;
  }
}

/** The proof of the Autopsy (25.1 to 25.6). `undefined` when the Bug has no witness. */
export function buildProofView(witness: VerdictWitness | undefined): ProofView | undefined {
  if (witness === undefined) return undefined;
  const input: ProofInput = { call: witnessCall(witness, witness.export) };
  const outcome = witness.mutatedOutcome;
  if (outcome !== undefined && outcome.kind === "value") {
    const view = landingWitnessView(witness);
    if (view.kind === "table") return { kind: "table", input, rows: view.rows };
  }
  return {
    kind: "text",
    input,
    spec:
      "expectedError" in witness
        ? `throws: ${witness.expectedError}`
        : formatValue(witness.expected),
    bug: outcome === undefined ? undefined : bugText(outcome),
  };
}
