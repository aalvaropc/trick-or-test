import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel: string): string => readFileSync(join(viewerRoot, rel), "utf8");

const html = read("index.html");
const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? "";

/** The value of one string constant of a source file, joined when it spans two lines. */
function constant(rel: string, name: string): string {
  const found = new RegExp(`const ${name} =\\s*"([^"]*)";`).exec(read(rel));
  if (found?.[1] === undefined) throw new Error(`no constant ${name} in ${rel}`);
  return found[1];
}

/** The `content` of every meta tag whose `name` or `property` is `key`. */
function metaContents(key: string): string[] {
  return [...head.matchAll(/<meta\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => new RegExp(`\\b(?:name|property)="${key.replace(/[.:]/g, "\\$&")}"`).test(tag))
    .map((tag) => /\bcontent="([^"]*)"/.exec(tag)?.[1] ?? "");
}

const eyebrow = constant("src/screens/Landing.tsx", "EYEBROW");
const lede = constant("src/screens/Landing.tsx", "LEDE");
const summary = `${eyebrow}. ${lede}`;

describe("the link preview tags of index.html", () => {
  it("1.1 the Summary is built from the Eyebrow and the Lede of the Landing", () => {
    expect(eyebrow).toBe("An audit for the tests your AI agent wrote");
    expect(lede).toBe(
      "Trick or Test plants one bug per promise in your Kiro spec, then shows which promises no test is watching.",
    );
  });

  it("1.1 the head holds one meta description whose content is the Summary", () => {
    expect(metaContents("description")).toEqual([summary]);
  });

  it("1.2 the head holds one og:description whose content is the Summary", () => {
    expect(metaContents("og:description")).toEqual([summary]);
  });

  it("1.3 the head holds one og:title with the App name and one og:type website", () => {
    expect(metaContents("og:title")).toEqual([constant("src/app/ScreenFrame.tsx", "APP_NAME")]);
    expect(metaContents("og:type")).toEqual(["website"]);
  });

  it("1.4 the head holds one theme-color equal to the ink token of tokens.css", () => {
    const ink = /--ink:\s*(#[0-9A-Fa-f]{6})\s*;/.exec(read("src/styles/tokens.css"))?.[1];
    expect(ink).toBeDefined();
    const found = metaContents("theme-color");
    expect(found).toHaveLength(1);
    expect(found[0]?.toLowerCase()).toBe(ink?.toLowerCase());
    expect(found[0]).toBe("#0C0E12");
  });

  it("1.4 index.html holds no colour literal other than the theme colour", () => {
    const hex = [...html.matchAll(/(?<![\w&])#[0-9A-Fa-f]{3,8}\b/g)].map((m) => m[0]);
    expect(hex).toEqual(["#0C0E12"]);
    expect(html).not.toMatch(/\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\(/i);
  });

  it("1.1 the helper finds a tag by property and reads its content, so the checks can fail", () => {
    expect(metaContents("og:nothing")).toEqual([]);
    expect(metaContents("viewport")).toEqual(["width=device-width, initial-scale=1.0"]);
  });
});
