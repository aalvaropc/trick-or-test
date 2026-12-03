import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string): string => readFileSync(join(root, path), "utf8");

/** The section `## Use it in your project` of the README, up to the next `## ` heading. */
const section = (): string => {
  const text = read("README.md");
  const start = text.indexOf("\n## Use it in your project\n");
  expect(start, "the README has a section Use it in your project").toBeGreaterThanOrEqual(0);
  const end = text.indexOf("\n## ", start + 1);
  return text.slice(start, end === -1 ? undefined : end);
};

describe("the README section Use it in your project", () => {
  it("8.1 gives the steps from install to report, in order", () => {
    const text = section();
    const steps = [
      "npm install --save-dev trick-or-test",
      "node_modules/.bin/trick-or-test init",
      '"lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"',
      ".kiro/specs/<name>/requirements.md",
      "`smith`",
      "node_modules/.bin/trick-or-test run --spec <name>",
      "`hunter`",
      "Load your own run",
    ];
    let from = 0;
    for (const step of steps) {
      const at = text.indexOf(step, from);
      expect(at, `${step} comes after the step before it`).toBeGreaterThanOrEqual(0);
      from = at + step.length;
    }
  });

  it("8.2 opens a run by dropping or choosing its files, and claims no URL", () => {
    const text = section();
    expect(text).toContain(
      "drop the three files of `reports/` on it, or choose them with the file picker",
    );
    expect(text).toContain("The viewer has no way to open a run from a link.");
    expect(text).not.toMatch(/[?&](run|report|file|url)=/i);
  });

  it("8.3 says how to install the Power from a folder in Kiro", () => {
    const text = section();
    expect(text).toContain("**Import power from a folder**");
    expect(text).toContain("`node_modules/trick-or-test/power`");
  });

  it("8.1 names no absolute path and no npx", () => {
    const text = section();
    expect(text).not.toMatch(/(^|[\s(`])\/(home|Users|tmp)\//);
    expect(text).not.toMatch(/\bnpx\b/);
  });
});

describe("tech.md and structure.md", () => {
  it("8.4 tech.md lists npm run check:foreign in its table of commands", () => {
    const row = read(".kiro/steering/tech.md")
      .split("\n")
      .find((line) => line.startsWith("| `npm run check:foreign`"));
    expect(row).toBeDefined();
    expect(row).toContain("temporary folder");
  });

  it("8.4 structure.md places the Power in packages/engine/power/ and names the agents and the templates", () => {
    const text = read(".kiro/steering/structure.md");
    expect(text).toContain("packages/engine/power/");
    expect(text).toContain("packages/engine/templates/");
    expect(text).toContain(".kiro/agents/");
    expect(text).not.toMatch(/^power\/\s/m);
  });
});
