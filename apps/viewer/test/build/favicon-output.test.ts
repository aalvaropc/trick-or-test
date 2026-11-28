import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = resolve(root, "../../.trickortest/favicon-build");
const BUILD_TIMEOUT_MS = 180_000;

let html = "";

describe("favicon in the production build", () => {
  beforeAll(async () => {
    rmSync(outDir, { recursive: true, force: true });
    await build({
      root,
      configFile: join(root, "vite.config.ts"),
      logLevel: "silent",
      build: { outDir, emptyOutDir: true },
    });
    html = readFileSync(join(outDir, "index.html"), "utf8");
  }, BUILD_TIMEOUT_MS);

  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  function iconLinks(): string[] {
    return [...html.matchAll(/<link\b[^>]*>/g)]
      .map((m) => m[0])
      .filter((tag) => /\brel="icon"/.test(tag) && /\btype="image\/svg\+xml"/.test(tag));
  }

  function iconHref(): string {
    const href = /\bhref="([^"]*)"/.exec(iconLinks()[0] ?? "")?.[1];
    return href ?? "";
  }

  it("15.12 the built index.html has exactly one SVG icon link", () => {
    expect(iconLinks()).toHaveLength(1);
  });

  it("15.12 the icon href is under /trick-or-test/assets/ and ends with .svg", () => {
    const href = iconHref();
    expect(href.startsWith("/trick-or-test/assets/")).toBe(true);
    expect(href.endsWith(".svg")).toBe(true);
  });

  it("15.12 the build output holds the icon file with the bytes of the source", () => {
    const built = join(outDir, iconHref().slice("/trick-or-test/".length));
    expect(existsSync(built)).toBe(true);
    const source = readFileSync(join(root, "src/assets/favicon.svg"));
    expect(readFileSync(built).equals(source)).toBe(true);
  });

  it("15.12 the built index.html holds no data: URI", () => {
    expect(html).not.toMatch(/data:/);
  });
});
