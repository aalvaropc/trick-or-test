import { describe, expect, it } from "vitest";
import { baselineFailures } from "../../src/core/baseline-failures.js";

const suite = {
  files: [
    {
      path: "test/a.test.ts",
      tests: [
        { name: "a passes", status: "passed" },
        { name: "a fails", status: "failed" },
      ],
    },
    { path: "test/broken.test.ts", tests: [{ name: "test/broken.test.ts", status: "failed" }] },
    { path: "test/b.test.ts", tests: [{ name: "b fails", status: "failed" }] },
  ],
  failureMessages: [
    [null, "\n\n  AssertionError: expected 1 to be 2\n    at test/a.test.ts:3:5"],
    ["Error: Cannot find module './missing'"],
    [null],
  ],
};

describe("baselineFailures", () => {
  it("8.1 lists each failing test in the order of the engine, a file-level failure named after its file", () => {
    expect(baselineFailures(suite).map((f) => [f.file, f.name])).toEqual([
      ["test/a.test.ts", "a fails"],
      ["test/broken.test.ts", "test/broken.test.ts"],
      ["test/b.test.ts", "b fails"],
    ]);
  });

  it("8.1 the message is the first non-empty line of the first failure message, trimmed", () => {
    expect(baselineFailures(suite)[0]?.message).toBe("AssertionError: expected 1 to be 2");
    expect(baselineFailures(suite)[1]?.message).toBe("Error: Cannot find module './missing'");
  });

  it("8.1 the message is the empty string when Vitest gave none", () => {
    expect(baselineFailures(suite)[2]?.message).toBe("");
    const { failureMessages: _none, ...withoutMessages } = suite;
    expect(baselineFailures(withoutMessages).map((f) => f.message)).toEqual(["", "", ""]);
  });

  it("8.1 a message longer than 160 characters is cut to 160 with … as its last character", () => {
    const long = "x".repeat(200);
    const cut = baselineFailures({
      files: [{ path: "t.test.ts", tests: [{ name: "t", status: "failed" }] }],
      failureMessages: [[long]],
    })[0]?.message;
    expect(cut).toHaveLength(160);
    expect(cut).toBe(`${"x".repeat(159)}…`);
  });

  it("8.1 a message of exactly 160 characters is kept whole", () => {
    const exact = "y".repeat(160);
    expect(
      baselineFailures({
        files: [{ path: "t.test.ts", tests: [{ name: "t", status: "failed" }] }],
        failureMessages: [[exact]],
      })[0]?.message,
    ).toBe(exact);
  });

  it("8.1 no failing test gives an empty list", () => {
    expect(
      baselineFailures({
        files: [{ path: "t.test.ts", tests: [{ name: "t", status: "passed" }] }],
      }),
    ).toEqual([]);
  });
});
