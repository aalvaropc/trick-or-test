import { existsSync, readFileSync } from "node:fs";
import { hostname } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string): string => readFileSync(join(root, path), "utf8");

const REPORT = "reports/lock/post-hook-timing.md";

/** The section `## The Lock` of the README, up to the next `## ` heading. */
const lockSection = (): string => {
  const text = read("README.md");
  const start = text.indexOf("\n## The Lock\n");
  if (start === -1) return "";
  const end = text.indexOf("\n## ", start + 1);
  return text.slice(start, end === -1 ? undefined : end);
};

/** The sentences of a text: split after a full stop that ends a sentence. */
const sentencesOf = (text: string): string[] =>
  text
    .replace(/\n+/g, " ")
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim());

/** The two figures and the machine words of the timing report. */
const reportFigures = (): { inProcess: string; asProcess: string; machine: string } => {
  const report = read(REPORT);
  return {
    inProcess: /post-hook in process: (\d+) ms/.exec(report)?.[1] ?? "missing",
    asProcess: /post-hook as process: (\d+) ms/.exec(report)?.[1] ?? "missing",
    machine: /^- Machine: (.+)$/m.exec(report)?.[1] ?? "missing",
  };
};

describe("the Lock section of the README", () => {
  it("13.12 the README has a section The Lock", () => {
    expect(lockSection(), "## The Lock").not.toBe("");
  });

  it("13.12 the hooks need the build; without it every call goes through and each prompt says so", () => {
    const section = lockSection();
    expect(section).toContain(
      "The hooks need the built engine: run `npm run build` after a clone.",
    );
    expect(section).toContain(
      "Without the build, the Launcher lets every call through, so the Lock is off, and each prompt says so.",
    );
  });

  it("9.14 once the build exists, a line reports the hook calls with a missing, failing or crashing hook", () => {
    expect(lockSection()).toContain(
      "Once the build exists, a line at the next prompt reports how many hook calls ran with a missing, failing or crashing hook.",
    );
  });

  it("13.12 the section asks for no refresh after npm ci", () => {
    const section = lockSection();
    expect(section).toContain("A fresh clone needs no refresh");
    for (const sentence of sentencesOf(section)) {
      expect(sentence.includes("npm ci") && sentence.includes("refresh"), sentence).toBe(false);
    }
  });

  it("13.12 after a pull with a refreshed manifest, the Lock denies until a person refreshes there", () => {
    expect(lockSection()).toContain(
      "After a pull that brings a refreshed manifest, the Lock denies writes and shell commands in that clone until a person runs `npm run lock:refresh` there.",
    );
  });

  it("13.12 a person runs npm run lock:refresh in a terminal outside Kiro", () => {
    expect(lockSection()).toContain(
      "a person runs `npm run lock:refresh` in a terminal outside Kiro",
    );
  });

  it("15.1 the section links to docs/lock-matrix.md, which exists", () => {
    expect(lockSection()).toContain("](docs/lock-matrix.md)");
    expect(existsSync(join(root, "docs", "lock-matrix.md"))).toBe(true);
  });

  it("5.12 one sentence gives both figures, the machine and the report file", () => {
    const { inProcess, asProcess, machine } = reportFigures();
    const sentence = sentencesOf(lockSection()).find((entry) => entry.includes(`\`${REPORT}\``));
    expect(sentence, `a sentence that names ${REPORT}`).toBeDefined();
    expect(sentence).toContain("200 locked files of 10 KiB each");
    expect(sentence).toContain(`${inProcess} ms in process`);
    expect(sentence).toContain(`${asProcess} ms as a process`);
    expect(sentence).toContain(machine);
  });

  it("5.12 the section states no other number of ms, seconds or percent", () => {
    const { inProcess, asProcess } = reportFigures();
    const figures = [...lockSection().matchAll(/(\d+(?:\.\d+)?)\s*(ms|seconds?|%)/g)].map(
      (match) => match[0],
    );
    expect(figures).toEqual([`${inProcess} ms`, `${asProcess} ms`]);
  });

  it("5.12 the section names no hostname and no absolute path", () => {
    const section = lockSection();
    const host = hostname();
    if (host.length > 3 && host !== "localhost") expect(section).not.toContain(host);
    expect(section).not.toMatch(/(^|[\s(`])\/[A-Za-z]/);
    expect(section).not.toMatch(/\b[A-Za-z]:\\/);
  });

  it('13.12 the README never says that the tool "prevents cheating"', () => {
    expect(read("README.md")).not.toContain("prevents cheating");
  });
});
