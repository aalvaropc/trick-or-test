import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const viewerRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = resolve(viewerRoot, "../..");
const copyPath = join(viewerRoot, "public/social-preview.png");
const brandPath = join(repoRoot, "docs/brand/social-preview.png");
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Width and height from the IHDR chunk, which follows the 8-byte signature. */
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  expect(bytes.subarray(12, 16).toString("latin1")).toBe("IHDR");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("the preview image", () => {
  it("1.5 public/social-preview.png exists", () => {
    expect(existsSync(copyPath)).toBe(true);
  });

  it("1.5 public/social-preview.png has the bytes of docs/brand/social-preview.png", () => {
    expect(readFileSync(copyPath).equals(readFileSync(brandPath))).toBe(true);
  });

  it("1.5 the copy is a PNG of 1280 by 640", () => {
    expect(pngSize(readFileSync(copyPath))).toEqual({ width: 1280, height: 640 });
  });

  it("1.10 the brand README has a row for social-preview.png that names the copy in the viewer", () => {
    const readme = readFileSync(join(repoRoot, "docs/brand/README.md"), "utf8");
    const rows = readme.split("\n").filter((line) => line.startsWith("| `social-preview.png`"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain("`apps/viewer/public/social-preview.png`");
    expect(rows[0]).toContain("link preview");
  });
});
