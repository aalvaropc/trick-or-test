// The one place of the Lock that reads the clock (agent-guard Requirement 10.3). The Lock_Core
// never reads it; the Hook_Shell passes the time in.

/** The current time as an ISO 8601 UTC string, for the `time` of a Lock_Log line. */
export type Clock = () => string;

export const systemClock: Clock = () => new Date().toISOString();

/** Milliseconds since the epoch, for the timings of the Lock_File. */
export const nowMs = (): number => Date.now();
