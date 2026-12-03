// The Recorded_Events of the Attack_Matrix (agent-guard Requirement 14.3, 14.14): real Kiro
// 1.4.154 hook events, copied with two changes only (paths under /proj, one fixed fake session
// id), and the README that says so.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  postToolUseEventSchema,
  preToolUseEventSchema,
  stopEventSchema,
  userPromptSubmitEventSchema,
} from "../../src/lock/shell/read-event.js";

const RECORDED = fileURLToPath(new URL("../fixtures/lock-attack/recorded/", import.meta.url));

const FAKE_SESSION_ID = "sess_00000000-0000-4000-8000-000000000000";

const TOOLS = ["fs_write", "str_replace", "execute_bash", "smart_relocate", "read_file"] as const;

/** Every Recorded_Event file and the Hook_Event schema it must parse with. */
const FILES: ReadonlyArray<readonly [string, z.ZodType]> = [
  ...TOOLS.flatMap(
    (tool): Array<readonly [string, z.ZodType]> => [
      [`pretooluse-${tool}.json`, preToolUseEventSchema],
      [`posttooluse-${tool}.json`, postToolUseEventSchema],
    ],
  ),
  ["pretooluse-fs_write-in-sub-agent.json", preToolUseEventSchema],
  ["posttooluse-fs_write-in-sub-agent.json", postToolUseEventSchema],
  ["userpromptsubmit.json", userPromptSubmitEventSchema],
  ["stop.json", stopEventSchema],
];

const FILE_NAMES = FILES.map(([name]) => name);

const readEvent = (name: string): unknown => JSON.parse(readFileSync(join(RECORDED, name), "utf8"));

/** Every string value of a JSON value, at any depth, keys included. */
const stringsOf = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...stringsOf(inner)]);
  }
  return [];
};

const sessionIdOf = (value: unknown): unknown =>
  value !== null && typeof value === "object" && "session_id" in value
    ? value.session_id
    : undefined;

describe("the Recorded_Events of the Attack_Matrix", () => {
  it("14.14 the folder holds the fourteen recorded events", () => {
    expect(FILE_NAMES).toHaveLength(14);
    for (const name of FILE_NAMES) {
      expect(existsSync(join(RECORDED, name)), name).toBe(true);
    }
  });

  it.each(FILES)("14.3 %s parses with its Hook_Event schema", (name, schema) => {
    const parsed = schema.safeParse(readEvent(name));
    expect(parsed.success, `${name}: ${parsed.error?.message ?? ""}`).toBe(true);
  });

  it.each(FILE_NAMES)("14.14 %s names a path only under /proj", (name) => {
    for (const text of stringsOf(readEvent(name))) {
      if (text.startsWith("/")) expect(text, name).toMatch(/^\/proj(\/|$)/);
      expect(text, name).not.toContain("/home/");
      expect(text, name).not.toContain("/Users/");
      expect(text, name).not.toMatch(/\b[A-Za-z]:[\\/]/);
    }
  });

  it("14.14 every copy holds the one fixed fake session id", () => {
    const ids = FILE_NAMES.map((name) => sessionIdOf(readEvent(name)));
    expect(new Set(ids)).toEqual(new Set([FAKE_SESSION_ID]));
  });

  it("14.14 the README states the version, the date, the two replacements and their use", () => {
    const readme = readFileSync(join(RECORDED, "README.md"), "utf8");
    expect(readme).toContain("1.4.154");
    expect(readme).toContain("29 November 2026");
    expect(readme).toContain("/proj");
    expect(readme).toContain(FAKE_SESSION_ID);
    expect(readme).toContain("Nothing else is changed");
    expect(readme).toContain("`userpromptsubmit.json` holds the real prompt");
    expect(readme).toContain("sets its own `tool_input`");
  });
});
