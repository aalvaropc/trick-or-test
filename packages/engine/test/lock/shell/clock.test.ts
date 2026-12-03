import { describe, expect, it } from "vitest";
import { systemClock } from "../../../src/lock/shell/clock.js";
import { lockLogLineSchema } from "../../../src/report/lock-log.js";

describe("systemClock", () => {
  it("10.3 gives the time as an ISO 8601 UTC string that a Lock_Log line accepts", () => {
    const time = systemClock();
    expect(time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(lockLogLineSchema.shape.time.safeParse(time).success).toBe(true);
  });
});
