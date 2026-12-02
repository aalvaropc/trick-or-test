/**
 * The prime fixture of `prime-fixture.ts` plus the fields the Verdict reads and that file lacks:
 * `baselineTests` (property and example kinds, with claims), `mutantCounts`, `strykerCounts`,
 * `claimCounts`, `requirements`, a timestamp with a time of day, a commit longer than 7 characters,
 * a seed and a spec name.
 *
 * The declared counts are inputs of the formulas of the Verdict (the check band, the Figures, the
 * claims block). Each screen block reads its own field, so these values are not forced to agree
 * with the mutants listed in the files. The numbers are small primes (13, 17, 19, 23, 29, 31, 37,
 * 41, 43, 47, 53) so that a number on the page points to one source.
 *
 * Every name and title below holds no digit, so every digit on the page is a number to explain.
 */
import { buildPrimeFixture, type PrimeExpected } from "./prime-fixture.js";

const PROPERTY_TESTS = 19;
const EXAMPLE_TESTS = 31;

const STRYKER = { detected: 37, undetected: 16, total: 53 } as const;
const TWINS_MERGED = 29;

/** Counts of the spec mutants as the check band reads them (Killed to NotApplicable). */
const SPEC_STATUS_COUNTS = {
  Killed: 31,
  Survived: 29,
  Timeout: 0,
  Ghost: 13,
  InvalidWitness: 17,
  CompileError: 19,
  NotApplicable: 23,
} as const;

const CLAIM_COUNTS = {
  held: 43,
  notHeld: 30,
  notHeldOthersKilledAll: 13,
  notHeldOthersDidNot: 17,
  unchecked: 19,
  unknownCriterion: 23,
} as const;

const SEED = 47;
const TIMESTAMP = "2026-01-02T05:53:07.000Z";
const COMMIT = "c0ffee1d2e3f4a5b";
const SPEC_NAME = "pricing-cart";

const REQUIREMENT_TITLES: readonly { requirement: number; title: string }[] = [
  { requirement: 41, title: "Shipping and tax" },
  { requirement: 42, title: "Discounts and bulk prices" },
  { requirement: 43, title: "Internals" },
  { requirement: 44, title: "Extras" },
];

export interface StrayRowExpected {
  readonly species: string;
  readonly total: number;
  readonly caught: number;
  readonly through: number;
}

export interface PrimeVerdictExpected extends PrimeExpected {
  readonly tests: { readonly properties: number; readonly examples: number };
  readonly stryker: {
    readonly detected: number;
    readonly undetected: number;
    readonly total: number;
  };
  readonly twinsMerged: number;
  readonly specStatusCounts: Readonly<Record<keyof typeof SPEC_STATUS_COUNTS, number>>;
  readonly claimCounts: Readonly<Record<keyof typeof CLAIM_COUNTS, number>>;
  /** The criterion id of every claim of every baseline test, as written in the verdict text. */
  readonly claimCriterionIds: readonly string[];
  readonly requirementNumbers: readonly string[];
  readonly seed: number;
  /** The timestamp as written in the verdict text. */
  readonly timestamp: string;
  /** The full commit as written in the verdict text. */
  readonly commit: string;
  /** Counted strays per species: mechanical mutants of the fixture, read from its verdict text. */
  readonly strayRows: readonly StrayRowExpected[];
  /** Number of killing tests of the mutant the Card shows, read from the verdict text. */
  readonly cardKillingCount: number;
}

export interface PrimeVerdictFixture {
  readonly reportText: string;
  readonly verdictText: string;
  readonly expected: PrimeVerdictExpected;
}

type Record_ = Record<string, unknown>;

function isRecord(value: unknown): value is Record_ {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordList(value: unknown, what: string): Record_[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error(`prime-verdict-extras: ${what} is not a list of objects`);
  }
  return value;
}

/** Two letters per index, so that no test name holds a digit. */
const letters = (index: number): string =>
  String.fromCharCode(97 + Math.floor(index / 26)) + String.fromCharCode(97 + (index % 26));

type ClaimOutcome = "held" | "not-held" | "unchecked" | "unknown-criterion";
type ClaimSpec = { outcome: ClaimOutcome; otherTestsKilledAll?: boolean };

function claimSequence(): ClaimSpec[] {
  const sequence: ClaimSpec[] = [];
  const push = (n: number, claim: ClaimSpec): void => {
    for (let k = 0; k < n; k += 1) sequence.push({ ...claim });
  };
  push(CLAIM_COUNTS.held, { outcome: "held" });
  push(CLAIM_COUNTS.notHeldOthersKilledAll, { outcome: "not-held", otherTestsKilledAll: true });
  push(CLAIM_COUNTS.notHeldOthersDidNot, { outcome: "not-held", otherTestsKilledAll: false });
  push(CLAIM_COUNTS.unchecked, { outcome: "unchecked" });
  push(CLAIM_COUNTS.unknownCriterion, { outcome: "unknown-criterion" });
  return sequence;
}

function buildBaselineTests(criterionIds: readonly string[]): {
  tests: unknown[];
  claimCriterionIds: string[];
} {
  const total = PROPERTY_TESTS + EXAMPLE_TESTS;
  const claimsOf: Record_[][] = Array.from({ length: total }, () => []);
  const used = new Set<string>();
  claimSequence().forEach((spec, j) => {
    const criterion =
      spec.outcome === "unknown-criterion"
        ? `45.${(j % 4) + 1}`
        : (criterionIds[j % criterionIds.length] as string);
    used.add(criterion);
    claimsOf[j % total]?.push({ criterion, ...spec });
  });
  const tests = Array.from({ length: total }, (_, i) => {
    const kind = i < PROPERTY_TESTS ? "property" : "example";
    const file = kind === "property" ? "test/props.property.test.ts" : "test/cases.test.ts";
    const claims = claimsOf[i] ?? [];
    return {
      id: `${file}::check ${letters(i)}`,
      kind,
      ...(claims.length > 0 ? { claims } : {}),
    };
  });
  return { tests, claimCriterionIds: [...used] };
}

/** Builds the Run of `buildPrimeFixture()` with the extra verdict fields, and what they explain. */
export function buildPrimeVerdictFixture(): PrimeVerdictFixture {
  const base = buildPrimeFixture();
  const parsed: unknown = JSON.parse(base.verdictText);
  if (!isRecord(parsed) || !isRecord(parsed["metadata"])) {
    throw new Error("prime-verdict-extras: the verdict text of the fixture has no metadata");
  }
  const coverage = recordList(parsed["coverage"], "coverage");
  const mutants = recordList(parsed["mutants"], "mutants");

  const { tests, claimCriterionIds } = buildBaselineTests(base.expected.criterionIds);

  const verdict = {
    ...parsed,
    metadata: {
      ...parsed["metadata"],
      gitCommit: COMMIT,
      seed: SEED,
      timestamp: TIMESTAMP,
      specName: SPEC_NAME,
    },
    baselineTests: tests,
    mutantCounts: { spec: { ...SPEC_STATUS_COUNTS }, twinsMerged: TWINS_MERGED },
    strykerCounts: { ...STRYKER },
    claimCounts: {
      total:
        CLAIM_COUNTS.held +
        CLAIM_COUNTS.notHeld +
        CLAIM_COUNTS.unchecked +
        CLAIM_COUNTS.unknownCriterion,
      ...CLAIM_COUNTS,
    },
    requirements: REQUIREMENT_TITLES,
  };

  // Counted strays per species, in the fixture: mutants without a criterion.
  const bySpecies = new Map<string, { total: number; through: number }>();
  for (const m of mutants) {
    if (m["requirement"] !== undefined) continue;
    const species = String(m["species"]);
    const row = bySpecies.get(species) ?? { total: 0, through: 0 };
    row.total += 1;
    if (m["status"] !== "Killed") row.through += 1;
    bySpecies.set(species, row);
  }
  const strayRows = [...bySpecies].map(([species, row]) => ({
    species,
    total: row.total,
    caught: row.total - row.through,
    through: row.through,
  }));

  // The Card shows the first survivor of the first unguarded criterion.
  const firstUnguarded = coverage.find((c) => c["status"] === "unguarded")?.["criterion"];
  const cardMutant = mutants.find(
    (m) => m["requirement"] === firstUnguarded && m["status"] === "Survived",
  );
  const killing = cardMutant?.["killingTests"];
  const cardKillingCount = Array.isArray(killing) ? killing.length : 0;

  const requirementNumbers = REQUIREMENT_TITLES.map((r) => String(r.requirement));
  const expected: PrimeVerdictExpected = {
    ...base.expected,
    tests: { properties: PROPERTY_TESTS, examples: EXAMPLE_TESTS },
    stryker: { ...STRYKER },
    twinsMerged: TWINS_MERGED,
    specStatusCounts: { ...SPEC_STATUS_COUNTS },
    claimCounts: { ...CLAIM_COUNTS },
    claimCriterionIds,
    requirementNumbers,
    seed: SEED,
    timestamp: TIMESTAMP,
    commit: COMMIT,
    strayRows,
    cardKillingCount,
  };

  return {
    reportText: base.reportText,
    verdictText: JSON.stringify(verdict, null, 2),
    expected,
  };
}
