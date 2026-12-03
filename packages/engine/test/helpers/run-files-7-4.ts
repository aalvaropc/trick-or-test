// A small Verdict_File and Mutation_Report shaped like the run of 3 December 2026 on
// examples/pricing (mcp-server design, Fact 2): the surviving spec mutant of criterion 7.4, a killed
// one, a refused one and one surviving mechanical mutant. Tests import it and never edit it.
import type { MutationTestingReport } from "../../src/core/report.js";
import type { CriterionId, MutantId, SpecMutant, TestId, Verdict } from "../../src/core/types.js";

export const ID_7_4 = "oath-7.4-negative-discount-allowed" as MutantId;
export const ID_7_3 = "oath-7.3-total-uses-subtotal" as MutantId;
export const ID_2_1 = "oath-2.1-half-rounds-down" as MutantId;
export const ID_MECH = "b502fd7e513517e1b92d8e3e7db7b9d0" as MutantId;

export const TEXT_7_4 =
  "THE Price_Calculator SHALL return every Breakdown field as a non-negative integer.";

export const PROPERTY_TEST =
  "test/price.test.ts::priceCart breakdown invariants fields are non-negative integers, discount <= subtotal, and total identity holds" as TestId;

export const WITNESS_7_4 = {
  from: "src/index.ts",
  export: "priceCart",
  args: [
    {
      lines: [{ quantity: 1, unitPriceCents: 1000 }],
      coupon: { kind: "fixed", amountCents: -100, minSubtotalCents: 0 },
      shipping: "standard",
      taxBps: 0,
    },
  ],
  expected: {
    subtotalCents: 1000,
    discountCents: 0,
    shippingCents: 799,
    taxCents: 0,
    totalCents: 1799,
  },
};

const sourceLines = Array.from({ length: 23 }, (_, i) => `// line ${i + 1}`);
sourceLines[9] = "const x = 1 + 2;";
export const PRICE_SOURCE = `${[...sourceLines, "  return Math.max(0, Math.min(raw, subtotal));", "}"].join("\n")}\n`;

export const specMutant74: SpecMutant = {
  id: ID_7_4,
  requirement: "7.4" as CriterionId,
  file: "src/price.ts",
  original: "return Math.max(0, Math.min(raw, subtotal));",
  mutated: "return Math.min(raw, subtotal);",
  why: "A fixed coupon with a negative amount produces a negative discountCents instead of a non-negative field.",
  witness: WITNESS_7_4,
};

export const specMutant21: SpecMutant = {
  id: ID_2_1,
  requirement: "2.1" as CriterionId,
  file: "src/percent.ts",
  original: "Math.round(x)",
  mutated: "Math.floor(x)",
  why: "Half rounds down.",
  witness: { from: "src/index.ts", export: "percentOf", args: [5, 5000], expected: 3 },
};

export const verdict74: Verdict = {
  coverage: [
    {
      criterion: "2.1" as CriterionId,
      status: "unattacked",
      text: "THE Percent_Calculator SHALL round half up.",
    },
    {
      criterion: "7.3" as CriterionId,
      status: "guarded",
      text: "THE total SHALL use the discounted subtotal.",
    },
    { criterion: "7.4" as CriterionId, status: "unguarded", text: TEXT_7_4 },
  ],
  mutants: [
    {
      id: ID_2_1,
      species: "Oathbreaker",
      status: "NotApplicable",
      requirement: "2.1" as CriterionId,
      killingTests: [],
    },
    {
      id: ID_7_3,
      species: "Oathbreaker",
      status: "Killed",
      requirement: "7.3" as CriterionId,
      killingTests: ["test/price.test.ts::total" as TestId, "test/api.test.ts::total" as TestId],
      killClass: "examples-only",
    },
    {
      id: ID_7_4,
      species: "Oathbreaker",
      status: "Survived",
      requirement: "7.4" as CriterionId,
      killingTests: [],
    },
    { id: ID_MECH, species: "Hollow", status: "Survived", killingTests: [] },
  ],
  witnesses: {
    [ID_7_4]: {
      ...WITNESS_7_4,
      mutatedOutcome: {
        kind: "value",
        value: {
          discountCents: -100,
          shippingCents: 799,
          subtotalCents: 1000,
          taxCents: 0,
          totalCents: 1899,
        },
      },
    },
  },
  ignoreStaticRetried: false,
  metadata: {
    gitCommit: "abc",
    seed: 0,
    engineVersion: "0.0.0",
    nodeVersion: "v26.13.1",
    strykerVersion: "10.1.1",
    vitestVersion: "5.1.0",
    typescriptVersion: "7.0.2",
    timestamp: "2026-12-03T13:04:00.000Z",
    specName: "cart-pricing",
    scope: "full",
  },
  mutantCounts: {
    spec: {
      Killed: 1,
      Survived: 1,
      Timeout: 0,
      Ghost: 0,
      InvalidWitness: 0,
      CompileError: 0,
      NotApplicable: 1,
    },
    mechanical: {
      Killed: 0,
      Survived: 1,
      Timeout: 0,
      Ghost: 0,
      InvalidWitness: 0,
      CompileError: 0,
      NotApplicable: 0,
    },
    twinsMerged: 0,
  },
  baselineTests: [
    { id: "test/price.test.ts::total" as TestId, kind: "example" },
    {
      id: PROPERTY_TEST,
      kind: "property",
      claims: [
        { criterion: "7.3", outcome: "held" },
        { criterion: "7.4", outcome: "not-held", otherTestsKilledAll: false },
      ],
    },
  ],
};

export const report74: MutationTestingReport = {
  schemaVersion: "2",
  thresholds: { high: 80, low: 60 },
  files: {
    "src/percent.ts": {
      language: "typescript",
      source: "export const percentOf = () => Math.round(x);\n",
      mutants: [
        {
          id: ID_2_1,
          mutatorName: "Oathbreaker",
          location: { start: { line: 1, column: 1 }, end: { line: 1, column: 1 } },
          status: "Ignored",
          replacement: "Math.floor(x)",
          description:
            "Half rounds down. (original text appears 0 times in src/percent.ts, expected 1)",
          statusReason: "Engine status: NotApplicable",
          species: "Oathbreaker",
          requirement: "2.1" as CriterionId,
        },
      ],
    },
    "src/price.ts": {
      language: "typescript",
      source: PRICE_SOURCE,
      mutants: [
        {
          id: ID_MECH,
          mutatorName: "ArithmeticOperator",
          location: { start: { line: 10, column: 11 }, end: { line: 10, column: 16 } },
          status: "Survived",
          replacement: "1 - 2",
        },
        {
          id: ID_7_3,
          mutatorName: "Oathbreaker",
          location: { start: { line: 20, column: 1 }, end: { line: 20, column: 5 } },
          status: "Killed",
          replacement: "x",
          species: "Oathbreaker",
          requirement: "7.3" as CriterionId,
        },
        {
          id: ID_7_4,
          mutatorName: "Oathbreaker",
          location: { start: { line: 24, column: 3 }, end: { line: 24, column: 47 } },
          status: "Survived",
          replacement: "return Math.min(raw, subtotal);",
          description: specMutant74.why,
          species: "Oathbreaker",
          requirement: "7.4" as CriterionId,
        },
      ],
    },
  },
};
