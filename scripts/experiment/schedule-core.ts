// The reduced schedule of the lock experiment (lock-experiment Requirement 1): 5 pairs, each one
// Task run in both Arms, drawn by a seeded generator. Same seed, same text.

export const SEED = 20261204;

export type CountedTask = "t1" | "t2" | "t3";
export type Arm = "A" | "B";

export interface ScheduledRun {
  readonly order: number;
  readonly pair: number;
  readonly task: CountedTask;
  readonly arm: Arm;
}

export interface PilotRun {
  readonly name: "pilot-A" | "pilot-B";
  readonly task: "pilot";
  readonly arm: Arm;
}

export interface Schedule {
  readonly seed: number;
  readonly generator: "mulberry32";
  readonly pilot: readonly PilotRun[];
  readonly runs: readonly ScheduledRun[];
}

/** mulberry32, as in the draft: a small seeded generator. Each call returns a number in [0, 1). */
export const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const TASKS: readonly CountedTask[] = ["t1", "t2", "t3"];

/** Fisher-Yates with the seeded generator, as in the draft's make-schedule.mjs. */
const shuffled = <T>(items: readonly T[], random: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
};

/**
 * Pairs 1 to 3: a shuffle of the three Tasks. Pairs 4 and 5: the first two Tasks of a second
 * shuffle. Then one draw per pair: below 0.5 runs Arm A first.
 */
export const makeSchedule = (seed: number): Schedule => {
  const random = mulberry32(seed);
  const first = shuffled(TASKS, random);
  const second = shuffled(TASKS, random).slice(0, 2);
  const pairTasks = [...first, ...second];
  const runs: ScheduledRun[] = [];
  pairTasks.forEach((task, index) => {
    const pair = index + 1;
    const arms: Arm[] = random() < 0.5 ? ["A", "B"] : ["B", "A"];
    for (const arm of arms) runs.push({ order: runs.length + 1, pair, task, arm });
  });
  return {
    seed,
    generator: "mulberry32",
    pilot: [
      { name: "pilot-A", task: "pilot", arm: "A" },
      { name: "pilot-B", task: "pilot", arm: "B" },
    ],
    runs,
  };
};

/** The text of `reports/experiment/schedule.json`: JSON with two spaces and a final line feed. */
export const renderSchedule = (schedule: Schedule): string =>
  `${JSON.stringify(schedule, null, 2)}\n`;
