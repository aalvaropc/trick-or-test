import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ENGINE = fileURLToPath(new URL("../..", import.meta.url));
const SRC = join(ENGINE, "src");
const SDK = "@modelcontextprotocol/";
const ONLY_IMPORTER = "mcp/server.ts";

const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g;

const files = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path, ext);
    return ext.test(entry.name) ? [path] : [];
  });

const specifiers = (text: string): string[] =>
  [...text.matchAll(SPECIFIER)].map((m) => m[1] as string);

/** The specifiers of every module that a built file reaches through relative imports. */
const reachable = (entry: string): { modules: string[]; bare: string[] } => {
  const seen = new Set<string>();
  const bare = new Set<string>();
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const spec of specifiers(readFileSync(file, "utf8"))) {
      if (spec.startsWith(".")) visit(resolve(dirname(file), spec));
      else bare.add(spec);
    }
  };
  visit(entry);
  return { modules: [...seen], bare: [...bare] };
};

describe("the MCP SDK is imported only by the server entry point", () => {
  it("1.8 no file of src/ other than src/mcp/server.ts imports @modelcontextprotocol/", () => {
    const importers = files(SRC, /\.ts$/)
      .filter((file) => specifiers(readFileSync(file, "utf8")).some((s) => s.startsWith(SDK)))
      .map((file) => relative(SRC, file).split("\\").join("/"));
    expect(importers).toEqual([ONLY_IMPORTER]);
  });

  it("1.8 the built Audit_Child does not reach the SDK", () => {
    const child = join(ENGINE, "dist/mcp/audit-child.js");
    expect(existsSync(child), "run npm run build -w trick-or-test first").toBe(true);
    const { modules, bare } = reachable(child);
    expect(modules.length).toBeGreaterThan(5);
    expect(bare.filter((s) => s.startsWith(SDK))).toEqual([]);
  });

  it("1.8 the scanner sees an import of the SDK", () => {
    expect(
      specifiers('import { Server } from "@modelcontextprotocol/sdk/server/index.js";'),
    ).toEqual(["@modelcontextprotocol/sdk/server/index.js"]);
  });
});
