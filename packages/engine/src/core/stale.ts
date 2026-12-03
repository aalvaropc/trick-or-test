// Whether the Run_Files are older than the files they describe (mcp-server Requirement 11.8). A
// plain comparison of modification times: a deleted file leaves no time behind and does not count.
// Pure: no `node:` import.

/** True when one input file was modified after the Verdict_File. */
export const isStale = (verdictMtimeMs: number, inputMtimesMs: readonly number[]): boolean =>
  inputMtimesMs.some((time) => time > verdictMtimeMs);
