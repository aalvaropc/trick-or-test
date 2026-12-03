import type { SealEntry } from "../../bestiary/coverage.js";
import { mutantHash } from "../../bestiary/mutant-hash.js";
import type { TimelineEntry } from "../../hunt/timeline.js";
import type { Mutant, RunModel } from "../../loader/run-model.js";
import { witnessView } from "../landing-witness.js";
import { STATE_WORDS } from "./state-words.js";

export type CardChoice = {
  kind: 1 | 2;
  mutant: Mutant;
  entry: SealEntry;
  moreUnguarded: number;
};

/**
 * Chooses the Card of Requirement 15, criterion 1. Pure and total.
 * Case 1: the first unguarded promise with a bug that got through. Case 2: no promise is
 * unguarded and the last of two or more timeline entries newly caught a planted bug of a
 * guarded promise. Otherwise nothing.
 */
export function chooseCard(
  coverage: readonly SealEntry[],
  mutants: readonly Mutant[],
  timeline: readonly TimelineEntry[],
): CardChoice | undefined {
  const unguarded = coverage.filter((entry) => entry.status === "unguarded");

  for (const entry of unguarded) {
    const planted = mutants.filter((m) => m.requirement === entry.criterion);
    const mutant =
      planted.find((m) => m.state === "survivor") ?? planted.find((m) => m.state === "in-the-dark");
    if (mutant !== undefined) {
      return { kind: 1, mutant, entry, moreUnguarded: unguarded.length - 1 };
    }
  }

  if (unguarded.length > 0 || timeline.length < 2) return undefined;
  const last = timeline[timeline.length - 1];
  if (last === undefined) return undefined;
  for (const entry of coverage) {
    if (entry.status !== "guarded") continue;
    for (const id of last.newlyKilledIds) {
      const mutant = mutants.find((m) => m.id === id);
      if (mutant?.requirement === entry.criterion && mutant.state === "killed") {
        return { kind: 2, mutant, entry, moreUnguarded: 0 };
      }
    }
  }
  return undefined;
}

export type CardProofRow = { field: string; spec: string; bug: string };

export type CardProof =
  | { kind: "table"; rows: CardProofRow[] }
  | { kind: "text"; spec: string; bug: string };

export type CardView = {
  mutantId: string;
  species: string;
  /** The state of the planted bug as the creature is drawn. */
  state: "survivor" | "in-the-dark" | "killed";
  stateWord: string;
  /** "<Species> · <state word>" */
  stateLine: string;
  autopsyHash: string;
  sealStatus: "guarded" | "unguarded";
  /** "<id> guarded" or "<id> unguarded" */
  idText: string;
  /** "Requirement <n>, <title>" or "Requirement <n>" */
  requirement: string;
  criterionText: string | undefined;
  /** The line of 15.2 or 15.3, when one applies. */
  note: string | undefined;
  bug: string | undefined;
  /** "<file> · line <n>" */
  where: string;
  proof: CardProof | undefined;
  failed: { text: string; tone: "good" | "bad" } | undefined;
};

const noteOf = (choice: CardChoice): string | undefined => {
  if (choice.kind === 2) return "Guarded since the previous run.";
  if (choice.moreUnguarded === 1) return "1 more unguarded promise is in the list below.";
  if (choice.moreUnguarded > 1) {
    return `${choice.moreUnguarded} more unguarded promises are in the list below.`;
  }
  return undefined;
};

/** "Requirement <n>, <title>", or "Requirement <n>" when the Verdict_File holds no title. Also read by the Bestiary. */
export const requirementOf = (model: RunModel, criterion: string): string => {
  const dot = criterion.indexOf(".");
  const n = dot === -1 ? criterion : criterion.slice(0, dot);
  const titles: unknown = model.verdict?.requirements;
  const found = Array.isArray(titles)
    ? model.verdict?.requirements?.find((r) => String(r.requirement) === n)
    : undefined;
  return found === undefined ? `Requirement ${n}` : `Requirement ${n}, ${found.title}`;
};

/** The description is read from the Mutation_Report entry of the id, never from the Run_Model's Mutant. */
export const descriptionOf = (model: RunModel, mutant: Mutant): string | undefined => {
  const file = model.report?.files?.[mutant.file];
  const entry = Array.isArray(file?.mutants)
    ? file.mutants.find((m) => m.id === mutant.id)
    : undefined;
  return typeof entry?.description === "string" && entry.description !== ""
    ? entry.description
    : undefined;
};

const proofOf = (model: RunModel, id: Mutant["id"]): CardProof | undefined => {
  const witnesses: unknown = model.verdict?.witnesses;
  if (typeof witnesses !== "object" || witnesses === null || !Object.hasOwn(witnesses, id)) {
    return undefined;
  }
  const witness = Object.entries(model.verdict?.witnesses ?? {}).find(([key]) => key === id)?.[1];
  if (witness === undefined) return undefined;
  const view = witnessView(witness);
  if (view.kind === "text") return { kind: "text", spec: view.spec, bug: view.bug };
  return {
    kind: "table",
    rows: view.rows
      .filter((row) => row.differs)
      .map((row) => ({ field: row.field, spec: row.spec, bug: row.bug })),
  };
};

const failedOf = (model: RunModel, mutant: Mutant): CardView["failed"] => {
  const killing: unknown = mutant.verdictEntry?.killingTests;
  const baseline: unknown = model.verdict?.baselineTests;
  if (!Array.isArray(killing) || !Array.isArray(baseline)) return undefined;
  return {
    text: `${killing.length} of ${baseline.length}`,
    tone: killing.length === 0 ? "bad" : "good",
  };
};

/** Every value of the Card comes from the open Run. A part whose source is absent is `undefined`. */
export function cardView(model: RunModel, choice: CardChoice): CardView {
  const { mutant, entry } = choice;
  const state =
    mutant.state === "killed" || mutant.state === "in-the-dark" ? mutant.state : "survivor";
  const stateWord = STATE_WORDS[state];
  const sealStatus = entry.status === "guarded" ? "guarded" : "unguarded";
  return {
    mutantId: mutant.id,
    species: mutant.species,
    state,
    stateWord,
    stateLine: `${mutant.species} · ${stateWord}`,
    autopsyHash: mutantHash(mutant.id),
    sealStatus,
    idText: `${entry.criterion} ${sealStatus}`,
    requirement: requirementOf(model, entry.criterion),
    criterionText: entry.text,
    note: noteOf(choice),
    bug: descriptionOf(model, mutant),
    where: `${mutant.file} · line ${mutant.location.start.line}`,
    proof: proofOf(model, mutant.id),
    failed: failedOf(model, mutant),
  };
}
