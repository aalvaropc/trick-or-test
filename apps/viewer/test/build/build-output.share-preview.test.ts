// Successor of build-output.licence-file.test.ts, retired in a deletion-only commit for the link
// preview (share-preview 3.3). Every test is kept word for word except "12.11", which now lets the
// built index.html hold the two absolute addresses of the link preview, exactly, and nothing else.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BUILD_TIMEOUT_MS = 180_000;

/** The only absolute addresses index.html may hold: og:image first, then og:url (share-preview 1.6, 1.7). */
const PREVIEW_ADDRESSES = [
  "https://aalvaropc.github.io/trick-or-test/social-preview.png",
  "https://aalvaropc.github.io/trick-or-test/",
] as const;

/** The text with each preview address removed where it is a whole quoted attribute value. */
function withoutPreviewAddresses(text: string): string {
  return PREVIEW_ADDRESSES.reduce((rest, address) => rest.replaceAll(`"${address}"`, '""'), text);
}

let outDir = "";
let html = "";
let assets: string[] = [];
let css = "";
let js = "";

function read(name: string): string {
  return readFileSync(join(outDir, "assets", name), "utf8");
}

describe("production build", () => {
  beforeAll(async () => {
    // The build must not depend on generated demo files (the folder is made by `npm run measure`).
    outDir = mkdtempSync(join(tmpdir(), "trick-or-test-build-"));
    await build({
      root,
      configFile: join(root, "vite.config.ts"),
      logLevel: "silent",
      build: { outDir, emptyOutDir: true },
    });
    html = readFileSync(join(outDir, "index.html"), "utf8");
    assets = readdirSync(join(outDir, "assets"));
    css = assets
      .filter((name) => name.endsWith(".css"))
      .map(read)
      .join("\n");
    js = assets
      .filter((name) => name.endsWith(".js"))
      .map(read)
      .join("\n");
  }, BUILD_TIMEOUT_MS);

  afterAll(() => {
    if (outDir.startsWith(join(tmpdir(), "trick-or-test-build-"))) {
      rmSync(outDir, { recursive: true, force: true });
    }
  });

  it("12.3 index.html references assets under /trick-or-test/", () => {
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? "");
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref.startsWith("/trick-or-test/assets/"), ref).toBe(true);
    }
  });

  it("10.3 the .woff2 files of both fonts are emitted", () => {
    const woff2 = assets.filter((name) => name.endsWith(".woff2"));
    expect(woff2.some((name) => name.startsWith("im-fell-english-"))).toBe(true);
    expect(woff2.some((name) => name.startsWith("jetbrains-mono-"))).toBe(true);
  });

  it("12.11 share-preview 3.3 no URL in the output points to a font CDN or another origin, except the two addresses of the link preview in index.html", () => {
    expect(withoutPreviewAddresses(html)).not.toMatch(/https?:\/\//);
    for (const address of PREVIEW_ADDRESSES) expect(html).toContain(`"${address}"`);
    expect(css).not.toMatch(/https?:\/\//);
    expect(css).not.toMatch(/url\(\s*["']?\/\//);
    expect(js).not.toMatch(
      /fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|cdn\.jsdelivr\.net|unpkg\.com/,
    );
    for (const match of css.matchAll(/url\(\s*["']?([^"')]+)/g)) {
      expect(match[1]?.startsWith("/trick-or-test/assets/"), match[1]).toBe(true);
    }
  });

  it("share-preview 3.3 the allowance covers only the two exact addresses", () => {
    expect(withoutPreviewAddresses('<meta content="https://example.com/">')).toMatch(/https?:\/\//);
    expect(
      withoutPreviewAddresses('<meta content="https://aalvaropc.github.io/trick-or-test/x.png">'),
    ).toMatch(/https?:\/\//);
  });

  it("8.4 the build emits font-licenses.txt at the root of its output, byte for byte as public/font-licenses.txt", () => {
    const emitted = join(outDir, "font-licenses.txt");
    expect(existsSync(emitted)).toBe(true);
    expect(readFileSync(emitted, "utf8")).toBe(
      readFileSync(join(root, "public/font-licenses.txt"), "utf8"),
    );
  });

  it("10.3 every font family whose .woff2 the build emits has its OFL text in the emitted font-licenses.txt", () => {
    const emitted = join(outDir, "font-licenses.txt");
    expect(existsSync(emitted)).toBe(true);
    const text = readFileSync(emitted, "utf8");
    const families = new Set(
      assets
        .filter((name) => name.endsWith(".woff2"))
        .map((name) => name.replace(/-latin-.*$/, "")),
    );
    expect(families.size).toBeGreaterThan(0);
    for (const family of families) {
      expect(text, family).toContain(`(@fontsource/${family} `);
    }
    const licences = text.split("SIL OPEN FONT LICENSE Version 1.1").length - 1;
    expect(licences).toBe(families.size);
  });

  it("12.16 public/fonts/ does not exist", () => {
    expect(existsSync(resolve(root, "public/fonts"))).toBe(false);
  });
});
