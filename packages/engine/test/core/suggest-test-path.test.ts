import { describe, expect, it } from "vitest";
import { suggestTestPath } from "../../src/core/suggest-test-path.js";

const base = {
  criterion: "7.4",
  mutantId: "oath-7.4-negative-discount-allowed",
  testGlobs: ["test/**/*.test.ts"],
};

describe("suggestTestPath", () => {
  it("12.7 the first free path is test/guard-<criterion>.test.ts", () => {
    expect(suggestTestPath({ ...base, existing: new Set(["test/price.test.ts"]) })).toBe(
      "test/guard-7.4.test.ts",
    );
  });

  it("12.7 when it exists, the slug of the mutant id is added, then a number from 2", () => {
    expect(suggestTestPath({ ...base, existing: new Set(["test/guard-7.4.test.ts"]) })).toBe(
      "test/guard-7.4-negative-discount-allowed.test.ts",
    );
    expect(
      suggestTestPath({
        ...base,
        existing: new Set([
          "test/guard-7.4.test.ts",
          "test/guard-7.4-negative-discount-allowed.test.ts",
        ]),
      }),
    ).toBe("test/guard-7.4-negative-discount-allowed-2.test.ts");
  });

  it("12.7 the folder is the fixed start of the first test glob", () => {
    expect(
      suggestTestPath({ ...base, testGlobs: ["spec/unit/**/*.test.ts"], existing: new Set() }),
    ).toBe("spec/unit/guard-7.4.test.ts");
    expect(suggestTestPath({ ...base, testGlobs: ["*.test.ts"], existing: new Set() })).toBe(
      "guard-7.4.test.ts",
    );
    expect(suggestTestPath({ ...base, testGlobs: [], existing: new Set() })).toBe(
      "test/guard-7.4.test.ts",
    );
  });

  it("12.7 an id without the prefix oath-<criterion>- uses the whole id as its slug", () => {
    expect(
      suggestTestPath({
        ...base,
        mutantId: "custom",
        existing: new Set(["test/guard-7.4.test.ts"]),
      }),
    ).toBe("test/guard-7.4-custom.test.ts");
  });
});
