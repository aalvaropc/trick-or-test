import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = resolve(viewerRoot, "../..");
const html = readFileSync(join(viewerRoot, "index.html"), "utf8");
const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? "";

const SITE = "https://aalvaropc.github.io/trick-or-test/";
const IMAGE = `${SITE}social-preview.png`;

/** The `content` of every meta tag whose `name` or `property` is `key`. */
function metaContents(key: string): string[] {
  return [...head.matchAll(/<meta\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => new RegExp(`\\b(?:name|property)="${key.replace(/[.:]/g, "\\$&")}"`).test(tag))
    .map((tag) => /\bcontent="([^"]*)"/.exec(tag)?.[1] ?? "");
}

describe("the absolute addresses of the link preview", () => {
  it("1.6 the head holds one og:url whose content is the Site address", () => {
    expect(metaContents("og:url")).toEqual([SITE]);
  });

  it("1.7 the head holds one og:image of the Preview image, 1280 by 640, with its alt from the brand README", () => {
    expect(metaContents("og:image")).toEqual([IMAGE]);
    expect(metaContents("og:image:width")).toEqual(["1280"]);
    expect(metaContents("og:image:height")).toEqual(["640"]);
    const alt =
      "The Survivor mark with the name Trick or Test and the line bugs these tests would never notice";
    expect(metaContents("og:image:alt")).toEqual([alt]);
    const brand = readFileSync(join(repoRoot, "docs/brand/README.md"), "utf8");
    expect(brand).toContain("bugs these tests would never notice");
  });

  it("1.8 the head holds a large-image twitter card with the same image and no title or description of its own", () => {
    expect(metaContents("twitter:card")).toEqual(["summary_large_image"]);
    expect(metaContents("twitter:image")).toEqual([IMAGE]);
    expect(metaContents("twitter:title")).toEqual([]);
    expect(metaContents("twitter:description")).toEqual([]);
  });

  it("1.9 the head holds no other absolute address, and no preview tag is a link or a script", () => {
    const addresses = [...html.matchAll(/https?:\/\/[^\s"'`)<>]+/g)].map((m) => m[0]).sort();
    expect([...new Set(addresses)]).toEqual([IMAGE, SITE].sort());
    for (const tag of [...head.matchAll(/<(?:link|script)\b[^>]*>/g)].map((m) => m[0])) {
      expect(tag).not.toMatch(/https?:\/\//);
    }
  });
});
