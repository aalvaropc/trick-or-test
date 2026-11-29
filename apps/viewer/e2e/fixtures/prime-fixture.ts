/**
 * Test data for check B3 (16.10). It is not a generated report: it is built here from small
 * tables so that every count is a different small prime or composite the screens must explain.
 *
 * Shape of the Run:
 *   7 guarded, 3 unguarded, 5 skipped and 2 unattacked Criteria;
 *   13 Spec_Mutants (9 killed on guarded Criteria, 4 surviving on unguarded ones);
 *   11 surviving and 13 killed mechanical mutants.
 *
 * The metadata values are recognisable and equal no count: 1.2.3, 4.5.6, 7.8.9, 5.0.0, 26.0.0 and
 * the date 2026-01-02. The time of day in the timestamp must never be shown.
 */

type Species = "Borderling" | "Miscount" | "Two-Face" | "Hollow" | "Impostor" | "Unclassified";
type KillClass = "examples-only" | "properties-only" | "both" | "unattributed";
type Outcome = "Killed" | "Survived";

interface MutantSpec {
  readonly id: string;
  readonly file: string;
  readonly line: number;
  readonly mutatorName: string;
  readonly species: Species | "Oathbreaker";
  readonly replacement: string;
  readonly requirement: string | undefined;
  readonly status: Outcome;
  readonly killingTests: readonly string[];
  readonly killClass: KillClass | undefined;
}

export interface PrimeExpected {
  readonly counts: {
    readonly guarded: number;
    readonly unguarded: number;
    readonly skipped: number;
    readonly unattacked: number;
    readonly survivingSpec: number;
    readonly killedSpec: number;
    readonly survivingMechanical: number;
    readonly killedMechanical: number;
  };
  /** Line numbers of every mutant. All are above 9, so the single digit 8 is never a line. */
  readonly lineNumbers: readonly number[];
  readonly criterionIds: readonly string[];
  /** Run-bar values that hold digits: tool versions and the date part of the timestamp. */
  readonly metadataTokens: readonly string[];
  /** Strings the screens may show that hold digits: removed from the page text before tokenising. */
  readonly digitStrings: readonly string[];
  /** Number of killing tests of each killed mutant, without repeats ("killed by N tests"). */
  readonly killingTestCounts: readonly number[];
  readonly killClassCounts: Readonly<Record<KillClass, number>>;
  /** Mutants per Species, as the legend shows them. */
  readonly speciesCounts: Readonly<Record<string, number>>;
  /** Counted mechanical mutants without a Criterion. */
  readonly strayCount: number;
}

export interface PrimeFixture {
  readonly reportText: string;
  readonly verdictText: string;
  readonly expected: PrimeExpected;
}

const FILES = ["src/price.ts", "src/tax.ts", "src/ship2.ts"] as const;

const GUARDED = ["41.1", "41.2", "41.3", "41.4", "41.5", "41.6", "41.7"] as const;
const UNGUARDED = ["42.1", "42.2", "42.3"] as const;
const SKIPPED = ["43.1", "43.2", "43.3", "43.4", "43.5"] as const;
const UNATTACKED = ["44.1", "44.2"] as const;

const CRITERION_TEXT: Readonly<Record<string, string>> = {
  "41.1": "Standard shipping is free at exactly 100.00 and above",
  "41.2": "A coupon never lowers the total below zero",
  "41.3": "Tax is rounded half up to the cent",
  "41.4": "Two items of 3 cents each cost 6 cents",
  "41.5": "An empty cart costs nothing",
  "41.6": "Express shipping adds 15.00 to the total",
  "41.7": "The discount is applied before tax",
  "42.1": "A negative discount is rejected",
  "42.2": "The threshold is checked before the coupon",
  "42.3": "Bulk prices start at 10 units",
  "43.1": "The cart reports its own rounding in 3 steps",
  "43.2": "The log lists 4 lines",
  "43.3": "Prices are shown with 2 decimals",
  "43.4": "The module is loaded once",
  "43.5": "The cart survives 1000 items",
  "44.1": "Gift wrapping is free",
  "44.2": "A loyalty point is worth 0.5 cents",
};

const SKIP_REASON: Readonly<Record<string, string>> = {
  "43.1": "No exported function shows the 3 rounding steps",
  "43.2": "The 4 log lines are internal",
  "43.3": "Formatting lives in the viewer, not in an export",
  "43.4": "Module loading is not observable from an export",
  "43.5": "The limit of 1000 items has no exported function",
};

const TEST_NAMES = [
  "test/price.test.ts::priceCart adds 2 items",
  "test/price.test.ts::priceCart free shipping at 100.00",
  "test/tax.property.test.ts::tax is monotone for 1 to 9 items",
  "test/ship.test.ts::shipping 3 rules",
] as const;

/** Species of the 24 mechanical mutants, in table order: 5, 6, 4, 3, 4 and 2. */
const MECHANICAL_SPECIES: readonly { species: Species; mutatorName: string; count: number }[] = [
  { species: "Borderling", mutatorName: "EqualityOperator", count: 5 },
  { species: "Miscount", mutatorName: "ArithmeticOperator", count: 6 },
  { species: "Two-Face", mutatorName: "ConditionalExpression", count: 4 },
  { species: "Hollow", mutatorName: "BlockStatement", count: 3 },
  { species: "Impostor", mutatorName: "MethodExpression", count: 4 },
  { species: "Unclassified", mutatorName: "SomethingNew", count: 2 },
];

const REPLACEMENT: Readonly<Record<Species, string>> = {
  Borderling: "<=",
  Miscount: "-",
  "Two-Face": "false",
  Hollow: "{}",
  Impostor: "max",
  Unclassified: "nothing",
};

const KILL_CLASSES: readonly KillClass[] = [
  "examples-only",
  "properties-only",
  "both",
  "unattributed",
];

function buildMutants(): MutantSpec[] {
  const mutants: MutantSpec[] = [];
  let line = 10;
  let killedIndex = 0;

  const killedFields = (): { killingTests: string[]; killClass: KillClass } => {
    const n = (killedIndex % 2) + 1;
    const first = killedIndex % TEST_NAMES.length;
    const tests = Array.from(
      { length: n },
      (_, k) => TEST_NAMES[(first + k) % TEST_NAMES.length] as string,
    );
    const killClass = KILL_CLASSES[killedIndex % KILL_CLASSES.length] as KillClass;
    killedIndex += 1;
    return { killingTests: tests, killClass };
  };

  const addSpec = (requirement: string, slug: string, status: Outcome): void => {
    line += 1;
    const killed = status === "Killed" ? killedFields() : undefined;
    mutants.push({
      id: `oath-${requirement}-${slug}`,
      file: FILES[line % FILES.length] as string,
      line,
      mutatorName: "SpecMutant",
      species: "Oathbreaker",
      replacement: "violated",
      requirement,
      status,
      killingTests: killed?.killingTests ?? [],
      killClass: killed?.killClass,
    });
  };

  // Guarded Criteria: all their Spec_Mutants are killed (9 in total).
  addSpec("41.1", "threshold-off-by-one", "Killed");
  addSpec("41.1", "threshold-removed", "Killed");
  addSpec("41.2", "coupon-negative-total", "Killed");
  addSpec("41.2", "coupon-doubled", "Killed");
  for (const id of GUARDED.slice(2)) addSpec(id, "broken", "Killed");
  // Unguarded Criteria: 4 surviving Spec_Mutants.
  addSpec("42.1", "negative-allowed", "Survived");
  addSpec("42.1", "negative-clamped-late", "Survived");
  addSpec("42.2", "order-swapped", "Survived");
  addSpec("42.3", "bulk-from-eleven", "Survived");

  // Mechanical mutants: 24 in total, 11 survive. (i * 7) % 24 is a permutation of 0..23.
  let n = 0;
  for (const group of MECHANICAL_SPECIES) {
    for (let k = 0; k < group.count; k += 1) {
      line += 1;
      const survives = (n * 7) % 24 < 11;
      const killed = survives ? undefined : killedFields();
      mutants.push({
        id: `mech-${group.species.toLowerCase()}-${n + 1}`,
        file: FILES[line % FILES.length] as string,
        line,
        mutatorName: group.mutatorName,
        species: group.species,
        replacement: REPLACEMENT[group.species],
        requirement: undefined,
        status: survives ? "Survived" : "Killed",
        killingTests: killed?.killingTests ?? [],
        killClass: killed?.killClass,
      });
      n += 1;
    }
  }
  return mutants;
}

function sourceOf(): string {
  return Array.from({ length: 60 }, () => "const a = b >= c;").join("\n");
}

const unique = <T>(items: readonly T[]): T[] => [...new Set(items)];

/** Builds the two files of the fixture Run, as JSON text, and what the screens must show. */
export function buildPrimeFixture(): PrimeFixture {
  const mutants = buildMutants();

  const files: Record<string, { language: string; source: string; mutants: unknown[] }> = {};
  for (const file of FILES)
    files[file] = { language: "typescript", source: sourceOf(), mutants: [] };
  for (const m of mutants) {
    files[m.file]?.mutants.push({
      id: m.id,
      mutatorName: m.mutatorName,
      location: { start: { line: m.line, column: 1 }, end: { line: m.line, column: 3 } },
      status: m.status,
      replacement: m.replacement,
      ...(m.killingTests.length > 0 ? { killedBy: [...m.killingTests] } : {}),
      species: m.species === "Oathbreaker" ? "Oathbreaker" : undefined,
      ...(m.requirement === undefined ? {} : { requirement: m.requirement }),
    });
  }
  const report = {
    schemaVersion: "2",
    thresholds: { high: 80, low: 60 },
    files,
  };

  const coverage = [
    ...GUARDED.map((criterion) => ({ criterion, status: "guarded" })),
    ...UNGUARDED.map((criterion) => ({ criterion, status: "unguarded" })),
    ...SKIPPED.map((criterion) => ({
      criterion,
      status: "skipped",
      reason: SKIP_REASON[criterion],
    })),
    ...UNATTACKED.map((criterion) => ({ criterion, status: "unattacked" })),
  ].map((entry) => ({ ...entry, text: CRITERION_TEXT[entry.criterion] }));

  const witnesses: Record<string, unknown> = {};
  for (const m of mutants) {
    if (m.requirement === undefined) continue;
    witnesses[m.id] = { from: m.file, export: "priceCart", args: [], expected: 0 };
  }

  const verdict = {
    coverage,
    mutants: mutants.map((m) => ({
      id: m.id,
      species: m.species,
      status: m.status,
      ...(m.requirement === undefined ? {} : { requirement: m.requirement }),
      killingTests: [...m.killingTests],
      ...(m.killClass === undefined ? {} : { killClass: m.killClass }),
    })),
    witnesses,
    ignoreStaticRetried: false,
    metadata: {
      gitCommit: "c0ffee1",
      seed: 0,
      engineVersion: "1.2.3",
      nodeVersion: "26.0.0",
      strykerVersion: "4.5.6",
      vitestVersion: "7.8.9",
      typescriptVersion: "5.0.0",
      timestamp: "2026-01-02T03:04:05.000Z",
    },
  };

  const spec = mutants.filter((m) => m.requirement !== undefined);
  const mechanical = mutants.filter((m) => m.requirement === undefined);
  const killed = mutants.filter((m) => m.status === "Killed");

  const killClassCounts: Record<KillClass, number> = {
    "examples-only": 0,
    "properties-only": 0,
    both: 0,
    unattributed: 0,
  };
  for (const m of killed) if (m.killClass !== undefined) killClassCounts[m.killClass] += 1;

  const speciesCounts: Record<string, number> = {};
  for (const m of mutants) speciesCounts[m.species] = (speciesCounts[m.species] ?? 0) + 1;

  const expected: PrimeExpected = {
    counts: {
      guarded: GUARDED.length,
      unguarded: UNGUARDED.length,
      skipped: SKIPPED.length,
      unattacked: UNATTACKED.length,
      survivingSpec: spec.filter((m) => m.status === "Survived").length,
      killedSpec: spec.filter((m) => m.status === "Killed").length,
      survivingMechanical: mechanical.filter((m) => m.status === "Survived").length,
      killedMechanical: mechanical.filter((m) => m.status === "Killed").length,
    },
    lineNumbers: unique(mutants.map((m) => m.line)),
    criterionIds: [...GUARDED, ...UNGUARDED, ...SKIPPED, ...UNATTACKED],
    metadataTokens: ["1.2.3", "4.5.6", "7.8.9", "5.0.0", "26.0.0", "2026-01-02"],
    digitStrings: unique([
      ...mutants.map((m) => m.id),
      ...mutants.map((m) => `${m.file}:${m.line}`),
      ...FILES,
      ...TEST_NAMES,
      ...Object.values(CRITERION_TEXT),
      ...Object.values(SKIP_REASON),
    ]),
    killingTestCounts: unique(killed.map((m) => m.killingTests.length)).sort((a, b) => a - b),
    killClassCounts,
    speciesCounts,
    strayCount: mechanical.length,
  };

  return {
    reportText: JSON.stringify(report, null, 2),
    verdictText: JSON.stringify(verdict, null, 2),
    expected,
  };
}
