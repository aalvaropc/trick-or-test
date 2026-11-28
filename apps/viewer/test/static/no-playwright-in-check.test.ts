import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = resolve(viewerRoot, "../..");

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("the Browser_Suite stays out of npm run check", () => {
  it("16.2 the root check script does not mention playwright or e2e", () => {
    const pkg: unknown = JSON.parse(read(join(repoRoot, "package.json")));
    const scripts = (pkg as { scripts?: Record<string, string> }).scripts ?? {};
    const check = scripts.check;
    expect(check).toBeTypeOf("string");
    expect(check?.toLowerCase()).not.toContain("playwright");
    expect(check?.toLowerCase()).not.toContain("e2e");
  });

  it("16.2 the root vitest config projects do not mention playwright or e2e", () => {
    const config = read(join(repoRoot, "vitest.config.ts")).toLowerCase();
    expect(config).not.toContain("playwright");
    expect(config).not.toContain("e2e");
  });

  it("16.2 the viewer vitest config does not include e2e/", () => {
    const config = read(join(viewerRoot, "vitest.config.ts")).toLowerCase();
    expect(config).not.toContain("e2e");
    expect(config).not.toContain("playwright");
  });
});
