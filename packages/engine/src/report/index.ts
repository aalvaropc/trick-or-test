// The `trick-or-test/report` subpath: report types and zod schemas only.
// It must stay free of `node:` imports (Requirement 10.4) and must not reach core/mutant-id.ts (Requirement 10.1).

export type {
  HistoryError,
  MutationTestingReport,
  ReportFile,
  ReportLocation,
  ReportMutant,
  ReportStatus,
} from "../core/report.js";
export {
  baselineTestSchema,
  claimCountsSchema,
  claimOutcomeSchema,
  claimSchema,
  coverageStatusSchema,
  criterionCoverageSchema,
  historyRecordSchema,
  killClassSchema,
  mutantCountsSchema,
  mutantResultSchema,
  mutantStatusSchema,
  mutationReportSchema,
  parseHistoryLines,
  reportFileSchema,
  reportMutantSchema,
  reportStatusSchema,
  requirementTitleSchema,
  runMetadataSchema,
  runScopeSchema,
  serializeHistoryRecord,
  speciesSchema,
  statusCountsSchema,
  strykerCountsSchema,
  testKindSchema,
  verdictSchema,
  verdictWitnessSchema,
  witnessSchema,
} from "../core/report.js";
export type {
  BaselineTest,
  Claim,
  ClaimCounts,
  ClaimOutcome,
  CoverageStatus,
  Criterion,
  CriterionCoverage,
  CriterionId,
  HistoryRecord,
  KillClass,
  MutantCounts,
  MutantId,
  MutantResult,
  MutantStatus,
  RequirementTitle,
  RunMetadata,
  RunScope,
  Species,
  StatusCounts,
  StrykerCounts,
  TestId,
  TestKind,
  Verdict,
  VerdictWitness,
  Witness,
} from "../core/types.js";
export type { WitnessTestError } from "../core/witness-test.js";
export { buildWitnessTest } from "../core/witness-test.js";
export type { LockConfig, LockProject } from "./lock-config.js";
export { lockConfigSchema, lockProjectSchema } from "./lock-config.js";
export type {
  LockLogAction,
  LockLogLine,
  LockLogLineError,
  LockLogParseResult,
} from "./lock-log.js";
export {
  lockLogActionSchema,
  lockLogLineSchema,
  parseLockLogLines,
  serializeLockLogLine,
} from "./lock-log.js";
export type { Manifest } from "./lock-manifest.js";
export { manifestSchema } from "./lock-manifest.js";
