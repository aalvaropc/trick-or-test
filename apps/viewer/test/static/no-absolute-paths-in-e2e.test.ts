import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

// An absolute machine path starts with one of the usual top-level folders.
// Paths under /proj and /srv are the only ones a test may use.
const MACHINE_PATH = /(?<![\w.:/-])\/(?:home|Users|root|tmp|var|etc|opt|mnt|usr|private)\/[\w.-]+/g;
const WINDOWS_PATH = /\b[A-Za-z]:\\[\w.-]+/g;

function findAbsolutePaths(text: string): string[] {
  const found = [...(text.match(MACHINE_PATH) ?? []), ...(text.match(WINDOWS_PATH) ?? [])];
  return found.filter((p) => !p.startsWith("/proj/") && !p.startsWith("/srv/"));
}

describe("the Browser_Suite holds no absolute machine path", () => {
  const files = [
    ...listFiles(join(viewerRoot, "e2e")),
    join(viewerRoot, "playwright.config.ts"),
    join(viewerRoot, "tsconfig.e2e.json"),
  ];

  it("16.6 the scan covers the config files and the e2e folder", () => {
    expect(files.some((f) => f.endsWith("playwright.config.ts"))).toBe(true);
    expect(files.some((f) => f.endsWith("tsconfig.e2e.json"))).toBe(true);
    expect(files.some((f) => f.endsWith("routes.ts"))).toBe(true);
  });

  it("16.6 no scanned file contains an absolute machine path", () => {
    for (const file of files) {
      expect(findAbsolutePaths(readFileSync(file, "utf8")), file).toEqual([]);
    }
  });

  it("16.6 the scanner flags machine paths and allows /proj and /srv", () => {
    const homeSample = ["", "home", "someone", "x"].join("/");
    const homeExpected = ["", "home", "someone"].join("/");
    expect(findAbsolutePaths(homeSample)).toEqual([homeExpected]);
    expect(findAbsolutePaths("C:\\Users\\x")).toEqual(["C:\\Users"]);
    expect(findAbsolutePaths("/proj/app and /srv/app")).toEqual([]);
  });
});
