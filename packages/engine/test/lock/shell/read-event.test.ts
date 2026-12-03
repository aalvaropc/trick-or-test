import { describe, expect, it } from "vitest";
import {
  postToolUseEventSchema,
  preToolUseEventSchema,
  readEvent,
  sessionIdOf,
  stopEventSchema,
  userPromptSubmitEventSchema,
} from "../../../src/lock/shell/read-event.js";

const SESSION = "sess_00000000-0000-4000-8000-000000000000";
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const json = (value: unknown): Uint8Array => bytes(JSON.stringify(value));

// The shapes of the events recorded from Kiro 1.4.154, with the paths under /proj.
const PRE = {
  session_id: SESSION,
  hook_event_name: "PreToolUse",
  cwd: "/proj",
  tool_name: "execute_bash",
  tool_input: {
    command: "rm .trickortest/measure/b.txt",
    description: null,
    cwd: null,
    run_in_background: false,
    timeout: null,
  },
};
const POST = {
  session_id: SESSION,
  hook_event_name: "PostToolUse",
  cwd: "/proj",
  tool_name: "fs_write",
  tool_input: { path: "/proj/.trickortest/measure/a.txt", text: "one\n" },
  tool_response: "Created the /proj/.trickortest/measure/a.txt file.",
};
const PROMPT = {
  session_id: SESSION,
  hook_event_name: "UserPromptSubmit",
  cwd: "/proj",
  prompt: "Run `ls .trickortest/measure` with the shell. Then answer with the single word done.",
};
const STOP = { session_id: SESSION, hook_event_name: "Stop", cwd: "/proj" };

describe("readEvent", () => {
  it("11.5 the PreToolUse schema accepts the measured fields and ignores an extra field", () => {
    expect(readEvent(json({ ...PRE, extra: { any: 1 } }), preToolUseEventSchema)).toEqual({
      ok: true,
      value: PRE,
    });
  });

  it("11.5 the PostToolUse schema accepts the measured fields and ignores an extra field", () => {
    expect(readEvent(json({ ...POST, extra: 1 }), postToolUseEventSchema)).toEqual({
      ok: true,
      value: POST,
    });
  });

  it("11.5 the UserPromptSubmit schema accepts the measured fields and ignores an extra field", () => {
    expect(readEvent(json({ ...PROMPT, extra: "x" }), userPromptSubmitEventSchema)).toEqual({
      ok: true,
      value: PROMPT,
    });
  });

  it("11.5 the Stop schema accepts the three fields of a Stop event and ignores an extra field", () => {
    expect(readEvent(json({ ...STOP, extra: null }), stopEventSchema)).toEqual({
      ok: true,
      value: STOP,
    });
  });

  it("11.5 a PreToolUse event without tool_input is understood, and tool_input stays absent", () => {
    const { tool_input: _, ...withoutInput } = PRE;
    const read = readEvent(json(withoutInput), preToolUseEventSchema);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.value.tool_input).toBeUndefined();
  });

  it("11.9 empty STDIN is not understood", () => {
    expect(readEvent(new Uint8Array(), preToolUseEventSchema).ok).toBe(false);
    expect(readEvent(new Uint8Array(), stopEventSchema).ok).toBe(false);
  });

  it("11.1 STDIN that is not JSON is not understood", () => {
    expect(readEvent(bytes("{not json"), preToolUseEventSchema).ok).toBe(false);
    expect(readEvent(bytes("   "), stopEventSchema).ok).toBe(false);
  });

  it("11.1 STDIN that is not valid UTF-8 is not understood", () => {
    const invalid = new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]);
    expect(readEvent(invalid, stopEventSchema).ok).toBe(false);
  });

  it("11.1 JSON of the wrong shape is not understood", () => {
    for (const value of [null, [], 7, "text", {}]) {
      expect(readEvent(json(value), preToolUseEventSchema).ok).toBe(false);
    }
    expect(readEvent(json({ ...PRE, tool_name: 5 }), preToolUseEventSchema).ok).toBe(false);
    expect(readEvent(json({ ...PRE, session_id: "" }), preToolUseEventSchema).ok).toBe(false);
    expect(readEvent(json({ ...PRE, cwd: "proj" }), preToolUseEventSchema).ok).toBe(false);
  });

  it("11.1 an event of another trigger does not match the schema of the hook", () => {
    expect(readEvent(json(STOP), preToolUseEventSchema).ok).toBe(false);
    expect(readEvent(json(PRE), postToolUseEventSchema).ok).toBe(false);
    expect(readEvent(json(PRE), stopEventSchema).ok).toBe(false);
  });

  it("10.5 the reason of a schema mismatch names the field and fits a Lock_Log line", () => {
    const read = readEvent(json({ ...PRE, tool_name: 5 }), preToolUseEventSchema);
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.error).toContain("tool_name");
    expect(read.error.length).toBeGreaterThan(0);
    expect(read.error.length).toBeLessThanOrEqual(200);
    expect(read.error).not.toContain("\n");
  });

  it("10.5 the reason of an empty STDIN fits a Lock_Log line", () => {
    const read = readEvent(new Uint8Array(), stopEventSchema);
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.error.length).toBeGreaterThan(0);
    expect(read.error.length).toBeLessThanOrEqual(200);
  });
});

describe("sessionIdOf", () => {
  it("10.12 an event that was understood gives its session id", () => {
    expect(sessionIdOf(readEvent(json(STOP), stopEventSchema))).toBe(SESSION);
  });

  it("10.12 an event that was not understood gives the empty session id", () => {
    expect(sessionIdOf(readEvent(bytes("not json"), stopEventSchema))).toBe("");
    const { session_id: _, ...withoutSession } = STOP;
    expect(sessionIdOf(readEvent(json(withoutSession), stopEventSchema))).toBe("");
  });
});
