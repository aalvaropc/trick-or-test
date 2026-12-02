import type { SealEntry } from "../../bestiary/coverage.js";
import { statusWord } from "../verdict/promise-groups.js";
import { STATE_WORDS } from "../verdict/state-words.js";
import type { AutopsyBugState } from "./autopsy-headline.js";

export type PlateSeal = {
  kind: "closed" | "cracked" | "empty" | "skipped" | "unrecognised";
  text: string;
};

export type PlateView = {
  species: string;
  state: AutopsyBugState;
  /** "<Species> · <state label>", the state label never "in the dark" (23.2). */
  caption: string;
  /** False for a not-counted Bug: no creature and no frame (23.1). */
  drawsCreature: boolean;
  seal: PlateSeal | undefined;
  failedCount: { text: string; k: number; n: number } | undefined;
};

const SEAL_KIND: Record<SealEntry["status"], PlateSeal["kind"]> = {
  guarded: "closed",
  unguarded: "cracked",
  unattacked: "empty",
  skipped: "skipped",
  unrecognised: "unrecognised",
};

function stateLabel(state: AutopsyBugState): string {
  return state === "not-counted" ? "not counted" : STATE_WORDS[state];
}

function sealOf(coverage: SealEntry): PlateSeal {
  const text =
    coverage.status === "guarded" || coverage.status === "unguarded"
      ? `${coverage.criterion} ${statusWord(coverage)}`
      : statusWord(coverage);
  return { kind: SEAL_KIND[coverage.status], text };
}

/** 23.1 to 23.4. Pure; the coverage entry is undefined for an other bug. */
export function buildPlateView(
  species: string,
  state: AutopsyBugState,
  coverage: SealEntry | undefined,
  killingCount: number | undefined,
  baselineCount: number | undefined,
): PlateView {
  const counts = state === "survivor" || state === "killed" || state === "in-the-dark";
  const failedCount =
    counts && baselineCount !== undefined
      ? {
          k: killingCount ?? 0,
          n: baselineCount,
          text: `${killingCount ?? 0} of ${baselineCount} tests failed`,
        }
      : undefined;
  return {
    species,
    state,
    caption: `${species} · ${stateLabel(state)}`,
    drawsCreature: state !== "not-counted",
    seal: coverage === undefined ? undefined : sealOf(coverage),
    failedCount,
  };
}
