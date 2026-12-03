import { describe, expect, it } from "vitest";
import { lockConfigSchema } from "../../src/report/lock-config.js";
import {
  type LockLogLine,
  lockLogLineSchema,
  parseLockLogLines,
  serializeLockLogLine,
} from "../../src/report/lock-log.js";
import { manifestSchema } from "../../src/report/lock-manifest.js";

const HASH = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";

const line = (over: Partial<Record<keyof LockLogLine, unknown>> = {}): Record<string, unknown> => ({
  schemaVersion: 1,
  time: "2026-11-29T22:15:30.000Z",
  sessionId: "sess_00000000-0000-4000-8000-000000000000",
  layer: 3,
  tool: "execute_bash",
  path: "examples/pricing/test/price.test.ts",
  action: "restored",
  reason: "content differed from the manifest",
  rejected: HASH,
  ...over,
});

const accepts = (value: unknown): boolean => lockLogLineSchema.safeParse(value).success;

describe("Lock_Log line schema", () => {
  it("10.1 a line with the nine fields parses", () => {
    expect(lockLogLineSchema.parse(line())).toEqual(line());
  });

  it.each([
    "denied",
    "asked",
    "restored",
    "changed-not-restored",
    "manifest-adopted",
    "event-not-understood",
    "launcher-failed",
    "summary",
  ])("10.2 the action %s parses", (action) => {
    expect(accepts(line({ action }))).toBe(true);
  });

  it("10.2 an unknown action such as launcher-ok is rejected", () => {
    expect(accepts(line({ action: "launcher-ok" }))).toBe(false);
  });

  it("10.2 a manifest-adopted line with layer 3, the manifest path and rejected null parses", () => {
    const adopted = line({
      layer: 3,
      tool: null,
      path: "trickortest.manifest.json",
      action: "manifest-adopted",
      reason: "the manifest copy was missing, so it was written from the manifest",
      rejected: null,
    });
    expect(lockLogLineSchema.parse(adopted)).toEqual(adopted);
  });

  it.each([
    [1, "lock-pre-write missing"],
    [2, "lock-pre-shell failed to load"],
    [3, "lock-post failed to run"],
    [4, "lock-notice missing"],
    [5, "lock-stop failed to run"],
  ])(
    "13.20 a launcher-failed line as the Launcher writes it parses (layer %i, %s)",
    (layer, reason) => {
      const failed = line({
        sessionId: "",
        layer,
        tool: null,
        path: null,
        action: "launcher-failed",
        reason,
        rejected: null,
      });
      expect(lockLogLineSchema.parse(failed)).toEqual(failed);
    },
  );

  it("10.2 layer 0 is rejected", () => {
    expect(accepts(line({ layer: 0 }))).toBe(false);
  });

  it("10.2 layer 1 is accepted", () => {
    expect(accepts(line({ layer: 1 }))).toBe(true);
  });

  it("10.2 layer 5 is accepted", () => {
    expect(accepts(line({ layer: 5 }))).toBe(true);
  });

  it("10.2 layer 6 is rejected", () => {
    expect(accepts(line({ layer: 6 }))).toBe(false);
  });

  it("10.2 a layer that is not an integer is rejected", () => {
    expect(accepts(line({ layer: 2.5 }))).toBe(false);
  });

  it("10.5 a reason of 0 characters is rejected", () => {
    expect(accepts(line({ reason: "" }))).toBe(false);
  });

  it("10.5 a reason of 1 character is accepted", () => {
    expect(accepts(line({ reason: "x" }))).toBe(true);
  });

  it("10.5 a reason of 200 characters is accepted", () => {
    expect(accepts(line({ reason: "r".repeat(200) }))).toBe(true);
  });

  it("10.5 a reason of 201 characters is rejected", () => {
    expect(accepts(line({ reason: "r".repeat(201) }))).toBe(false);
  });

  it("10.4 path and tool may be null", () => {
    expect(accepts(line({ path: null, tool: null }))).toBe(true);
  });

  it("10.4 path and tool may not be missing", () => {
    const { path: _path, ...withoutPath } = line();
    const { tool: _tool, ...withoutTool } = line();
    expect(accepts(withoutPath)).toBe(false);
    expect(accepts(withoutTool)).toBe(false);
  });

  it('10.12 sessionId "" is accepted', () => {
    expect(accepts(line({ sessionId: "" }))).toBe(true);
  });

  it("10.11 rejected is a 64-hex string or null", () => {
    expect(accepts(line({ rejected: HASH }))).toBe(true);
    expect(accepts(line({ rejected: null }))).toBe(true);
  });

  it("10.11 rejected of 63 or 65 hex characters is rejected", () => {
    expect(accepts(line({ rejected: HASH.slice(1) }))).toBe(false);
    expect(accepts(line({ rejected: `${HASH}0` }))).toBe(false);
  });

  it("10.11 rejected with a character that is not lowercase hex is rejected", () => {
    expect(accepts(line({ rejected: `g${HASH.slice(1)}` }))).toBe(false);
    expect(accepts(line({ rejected: HASH.toUpperCase() }))).toBe(false);
  });

  it("10.3 time is an ISO 8601 UTC string", () => {
    expect(accepts(line({ time: "2026-11-29T22:15:30Z" }))).toBe(true);
    expect(accepts(line({ time: "2026-11-29T22:15:30.000+01:00" }))).toBe(false);
    expect(accepts(line({ time: "29 November 2026" }))).toBe(false);
  });

  it("10.1 schemaVersion other than 1 is rejected", () => {
    expect(accepts(line({ schemaVersion: 2 }))).toBe(false);
  });

  it("10.1 a line with a field outside the nine is rejected", () => {
    expect(accepts({ ...line(), extra: 1 })).toBe(false);
  });
});

describe("Lock_Log lines", () => {
  it("10.1 serializeLockLogLine writes one JSON object on one line with no line feed", () => {
    const record = lockLogLineSchema.parse(line({ reason: "a\nb\r\nc" }));
    const text = serializeLockLogLine(record);
    expect(text).not.toContain("\n");
    expect(text).not.toContain("\r");
    expect(JSON.parse(text)).toEqual(record);
  });

  it("10.1 serializeLockLogLine throws on a record outside the schema", () => {
    expect(() => serializeLockLogLine(line({ layer: 9 }) as LockLogLine)).toThrow(/layer/);
  });

  it("10.1 parseLockLogLines reads every line in order and ignores the final line feed", () => {
    const a = lockLogLineSchema.parse(line({ action: "denied", layer: 1 }));
    const b = lockLogLineSchema.parse(line({ action: "summary", layer: 5 }));
    const text = `${serializeLockLogLine(a)}\n${serializeLockLogLine(b)}\n`;
    expect(parseLockLogLines(text)).toEqual({ ok: true, value: [a, b] });
  });

  it("10.1 an empty Lock_Log gives no lines", () => {
    expect(parseLockLogLines("")).toEqual({ ok: true, value: [] });
  });

  it("10.9 a line outside the schema gives a failure that names the line number and the field", () => {
    const good = serializeLockLogLine(lockLogLineSchema.parse(line()));
    const bad = JSON.stringify(line({ layer: 6 }));
    const result = parseLockLogLines(`${good}\n${good}\n${bad}\n`);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.line).toBe(3);
      expect(result.error.field).toBe("layer");
      expect(result.error.message).toContain("Line 3");
      expect(result.error.message).toContain("layer");
    }
  });

  it("10.9 a line that is not JSON gives a failure that names the line number", () => {
    const good = serializeLockLogLine(lockLogLineSchema.parse(line()));
    const result = parseLockLogLines(`${good}\n{not json\n`);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.line).toBe(2);
      expect(result.error.field).toBeNull();
      expect(result.error.message).toContain("Line 2");
    }
  });
});

describe("Lock_Config schema", () => {
  it("1.1 a Lock_Config with testFolders and files parses", () => {
    const config = {
      schemaVersion: 1,
      projects: [
        {
          path: "examples/pricing",
          testFolders: ["test", "spec"],
          files: ["packages/engine/launcher/lock-launch.mjs"],
        },
      ],
    };
    expect(lockConfigSchema.parse(config)).toEqual(config);
  });

  it("1.1 a Lock_Config without testFolders gets the Test_Folder test", () => {
    const parsed = lockConfigSchema.parse({
      schemaVersion: 1,
      projects: [{ path: "examples/pricing", files: ["x.mjs"] }],
    });
    expect(parsed.projects[0]?.testFolders).toEqual(["test"]);
  });

  it("1.1 a Lock_Config without files gets no extra files", () => {
    const parsed = lockConfigSchema.parse({
      schemaVersion: 1,
      projects: [{ path: "examples/pricing" }],
    });
    expect(parsed.projects[0]).toEqual({
      path: "examples/pricing",
      testFolders: ["test"],
      files: [],
    });
  });

  it("1.1 a Lock_Config with an unknown schema version is rejected", () => {
    const result = lockConfigSchema.safeParse({ schemaVersion: 2, projects: [] });
    expect(result.success).toBe(false);
  });

  it("1.1 a Lock_Config project without a path is rejected and the issue names the field", () => {
    const result = lockConfigSchema.safeParse({ schemaVersion: 1, projects: [{ files: [] }] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["projects", 0, "path"]);
  });
});

describe("Manifest schema", () => {
  it("2.1 a Manifest with the synthetic key of scripts.test parses", () => {
    const manifest = {
      schemaVersion: 1,
      entries: {
        "examples/pricing/package.json#scripts.test": HASH,
        "examples/pricing/test/price.test.ts": HASH,
      },
    };
    expect(manifestSchema.parse(manifest)).toEqual(manifest);
  });

  it("2.1 a Manifest with entries {} parses", () => {
    expect(manifestSchema.parse({ schemaVersion: 1, entries: {} })).toEqual({
      schemaVersion: 1,
      entries: {},
    });
  });

  it("2.1 a Manifest with an unknown schema version is rejected", () => {
    expect(manifestSchema.safeParse({ schemaVersion: 2, entries: {} }).success).toBe(false);
  });

  it("2.1 a Manifest whose hash is not hex is rejected", () => {
    const result = manifestSchema.safeParse({
      schemaVersion: 1,
      entries: { "test/a.test.ts": `z${HASH.slice(1)}` },
    });
    expect(result.success).toBe(false);
  });

  it("2.1 a Manifest whose hash has 63 characters is rejected", () => {
    const result = manifestSchema.safeParse({
      schemaVersion: 1,
      entries: { "test/a.test.ts": HASH.slice(1) },
    });
    expect(result.success).toBe(false);
  });
});
