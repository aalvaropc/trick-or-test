import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const scripts = (): Record<string, string> =>
  JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts;

describe("the lock:refresh script", () => {
  it("2.17 builds the engine first and stops before the program when the build fails", () => {
    expect(scripts()["lock:refresh"]).toBe(
      "npm run build -w trick-or-test && node packages/engine/dist/hooks/lock-refresh.js",
    );
  });

  it("13.13 the root script guard stays the commit guard", () => {
    expect(scripts().guard).toBe("node scripts/guard.ts");
  });

  it("13.13 the commands table of tech.md has a row for npm run lock:refresh", () => {
    const tech = readFileSync(join(root, ".kiro", "steering", "tech.md"), "utf8");
    const row = tech.split("\n").find((line) => line.startsWith("| `npm run lock:refresh`"));
    expect(row).toBeDefined();
    expect(row).toContain("person");
    expect(row).toContain("`lock`");
  });
});
