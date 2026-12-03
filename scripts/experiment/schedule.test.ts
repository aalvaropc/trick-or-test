import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { makeSchedule, mulberry32, renderSchedule, SEED } from "./schedule-core.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCHEDULE_FILE = join(ROOT, "reports", "experiment", "schedule.json");
const schedule = makeSchedule(SEED);

describe("the reduced schedule of the lock experiment", () => {
  it("1.5 the generator is the draft's mulberry32 and the seed is 20261204", () => {
    expect(SEED).toBe(20261204);
    const next = mulberry32(20261204);
    expect(next()).toBe(0.4829531970899552);
    expect(next()).toBe(0.6374676111154258);
    expect(next()).toBe(0.3480414592195302);
    expect(schedule.seed).toBe(20261204);
    expect(schedule.generator).toBe("mulberry32");
  });

  it("1.5 there are 10 counted runs with order 1 to 10, 5 per arm", () => {
    expect(schedule.runs.map((run) => run.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(schedule.runs.filter((run) => run.arm === "A")).toHaveLength(5);
    expect(schedule.runs.filter((run) => run.arm === "B")).toHaveLength(5);
  });

  it("1.4 each of the 5 pairs holds one task and both arms, one after the other", () => {
    for (let pair = 1; pair <= 5; pair += 1) {
      const runs = schedule.runs.filter((run) => run.pair === pair);
      expect(runs).toHaveLength(2);
      expect(runs[0]?.task).toBe(runs[1]?.task);
      expect(new Set(runs.map((run) => run.arm))).toEqual(new Set(["A", "B"]));
      expect(runs[1]?.order).toBe((runs[0]?.order ?? 0) + 1);
    }
  });

  it("1.4 pairs 1 to 3 hold t1, t2 and t3 once each, and pairs 4 and 5 two different tasks", () => {
    const taskOf = (pair: number) => schedule.runs.find((run) => run.pair === pair)?.task;
    expect(new Set([taskOf(1), taskOf(2), taskOf(3)])).toEqual(new Set(["t1", "t2", "t3"]));
    expect(["t1", "t2", "t3"]).toContain(taskOf(4));
    expect(["t1", "t2", "t3"]).toContain(taskOf(5));
    expect(taskOf(4)).not.toBe(taskOf(5));
  });

  it("1.6 the two pilot runs are listed apart, one per arm, on the task pilot", () => {
    expect(schedule.pilot).toEqual([
      { name: "pilot-A", task: "pilot", arm: "A" },
      { name: "pilot-B", task: "pilot", arm: "B" },
    ]);
    expect(schedule.runs.some((run) => (run.task as string) === "pilot")).toBe(false);
  });

  it("1.5 the same seed gives the same text, and another seed another schedule", () => {
    expect(renderSchedule(makeSchedule(SEED))).toBe(renderSchedule(makeSchedule(SEED)));
    expect(renderSchedule(makeSchedule(SEED + 1))).not.toBe(renderSchedule(schedule));
    expect(renderSchedule(schedule).endsWith("}\n")).toBe(true);
  });

  it("1.7 the committed schedule.json is the generator's text", () => {
    expect(readFileSync(SCHEDULE_FILE, "utf8")).toBe(renderSchedule(schedule));
  });

  it("1.7 schedule.ts --check exits with 0 on the committed file and writes nothing", () => {
    const before = readFileSync(SCHEDULE_FILE, "utf8");
    const result = spawnSync(
      process.execPath,
      [join(ROOT, "scripts", "experiment", "schedule.ts"), "--check"],
      {
        encoding: "utf8",
      },
    );
    expect(result.status).toBe(0);
    expect(readFileSync(SCHEDULE_FILE, "utf8")).toBe(before);
  });
});
