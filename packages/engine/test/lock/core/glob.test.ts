import { describe, expect, it } from "vitest";
import { hasGlob, matchGlob } from "../../../src/lock/core/glob.js";
import { parseCommand, type Word } from "../../../src/lock/core/shell-words.js";

/** The second word of `rm <word>`, as the tokeniser gives it. */
const word = (source: string): Word => parseCommand(`rm ${source}`, "/proj")[0]?.words[1] as Word;

const PATHS = [
  "/proj/test/a.ts",
  "/proj/test/b.ts",
  "/proj/test/ab.ts",
  "/proj/test/.hidden.ts",
  "/proj/test/sub/c.ts",
  "/proj/test/a.test.ts",
  "/proj/test/b.test.ts",
  "/proj/src/c.ts",
];

describe("hasGlob", () => {
  it("4.2 an unquoted *, ?, [...] or {a,b} is a glob", () => {
    expect(hasGlob(word("test/*"))).toBe(true);
    expect(hasGlob(word("test/?.ts"))).toBe(true);
    expect(hasGlob(word("test/[ab].ts"))).toBe(true);
    expect(hasGlob(word("test/{a,b}.ts"))).toBe(true);
  });

  it("4.2 a quoted or escaped glob character is not a glob", () => {
    expect(hasGlob(word("'test/*'"))).toBe(false);
    expect(hasGlob(word('"test/?.ts"'))).toBe(false);
    expect(hasGlob(word("test/\\*"))).toBe(false);
  });

  it("4.2 a [ without ] and a { without a comma are not globs", () => {
    expect(hasGlob(word("test/[a.ts"))).toBe(false);
    expect(hasGlob(word("test/{a}.ts"))).toBe(false);
    expect(hasGlob(word("plain.ts"))).toBe(false);
  });
});

describe("matchGlob", () => {
  it("4.2 * matches within one path segment and not a leading dot", () => {
    expect(matchGlob(word("test/*.ts"), "/proj", PATHS)).toEqual([
      "/proj/test/a.ts",
      "/proj/test/b.ts",
      "/proj/test/ab.ts",
      "/proj/test/a.test.ts",
      "/proj/test/b.test.ts",
    ]);
  });

  it("4.2 ? matches exactly one character", () => {
    expect(matchGlob(word("test/?.ts"), "/proj", PATHS)).toEqual([
      "/proj/test/a.ts",
      "/proj/test/b.ts",
    ]);
  });

  it("4.2 [...] matches one character of the class, and [!...] one outside it", () => {
    expect(matchGlob(word("test/[a-a].ts"), "/proj", PATHS)).toEqual(["/proj/test/a.ts"]);
    expect(matchGlob(word("test/[!a].ts"), "/proj", PATHS)).toEqual(["/proj/test/b.ts"]);
  });

  it("4.2 {a,b} matches each alternative", () => {
    expect(matchGlob(word("test/{a,b}.test.ts"), "/proj", PATHS)).toEqual([
      "/proj/test/a.test.ts",
      "/proj/test/b.test.ts",
    ]);
  });

  it("4.2 ** matches across folders", () => {
    expect(matchGlob(word("test/**/c.ts"), "/proj", PATHS)).toEqual(["/proj/test/sub/c.ts"]);
  });

  it("4.2 a quoted * matches only a file of that literal name", () => {
    expect(matchGlob(word("'test/*.ts'"), "/proj", PATHS)).toEqual([]);
    expect(matchGlob(word("'test/*.ts'"), "/proj", ["/proj/test/*.ts"])).toEqual([
      "/proj/test/*.ts",
    ]);
  });

  it("4.5 a relative pattern resolves against the base, and an absolute one does not", () => {
    expect(matchGlob(word("*.ts"), "/proj/test", PATHS)).toEqual([
      "/proj/test/a.ts",
      "/proj/test/b.ts",
      "/proj/test/ab.ts",
      "/proj/test/a.test.ts",
      "/proj/test/b.test.ts",
    ]);
    expect(matchGlob(word("/proj/src/*"), "/elsewhere", PATHS)).toEqual(["/proj/src/c.ts"]);
    expect(matchGlob(word("../src/*.ts"), "/proj/test", PATHS)).toEqual(["/proj/src/c.ts"]);
  });

  it("4.2 regular expression characters in a pattern are literal", () => {
    const paths = ["/proj/test/a.b+1", "/proj/test/aXb+1", "/proj/test/a.bb1", "/proj/test/a.b+$"];
    expect(matchGlob(word("test/a.b+*"), "/proj", paths)).toEqual([
      "/proj/test/a.b+1",
      "/proj/test/a.b+$",
    ]);
    expect(
      matchGlob(word("'test/a.(x)'*"), "/proj", ["/proj/test/a.(x)1", "/proj/test/a.x1"]),
    ).toEqual(["/proj/test/a.(x)1"]);
  });
});
