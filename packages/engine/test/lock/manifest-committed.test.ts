// The committed Manifest matches the repository (agent-guard Requirements 2.3, 2.9 and 2.18).
// `trickortest.manifest.json` at the repository root parses with `manifestSchema`, and every path
// that it lists exists and has the SHA-256 that it records: of the file's bytes, and for the
// synthetic key `<project>/package.json#scripts.test` of the value of that field. Because the
// committed bytes have the recorded hashes, the first Layer 3 run of a fresh clone can fill the
// Store from them (2.9). The test does not ask the Manifest to list every file under
// `examples/pricing/test/`: a new test file there is a Free_File until the next refresh, and
// `npm run check` stays green (2.18).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { type Manifest, manifestSchema } from "../../src/report/lock-manifest.js";

const ENGINE = fileURLToPath(new URL("../..", import.meta.url));
const REPO = resolve(ENGINE, "..", "..");

const MANIFEST = "trickortest.manifest.json";
const SCRIPTS_TEST_SUFFIX = "#scripts.test";

/** The one field of a package.json that the synthetic key names. */
const testScriptSchema = z.object({ scripts: z.object({ test: z.string() }) });

/** The Manifest of the repository, parsed with its schema. A missing file fails, naming it. */
const readManifest = (): Manifest => {
  let text: string;
  try {
    text = readFileSync(join(REPO, MANIFEST), "utf8");
  } catch (error) {
    throw new Error(`${MANIFEST} cannot be read at the repository root (${String(error)})`);
  }
  return manifestSchema.parse(JSON.parse(text));
};

const sha256 = (data: string | Buffer): string => createHash("sha256").update(data).digest("hex");

/** What a Manifest key names now: a SHA-256, or the reason that there is none. */
type Found = { readonly sha256: string } | { readonly absent: string };

/**
 * The SHA-256 of what a Manifest key names in the repository: the bytes of a file, or, for the
 * synthetic key `<project>/package.json#scripts.test`, the value of that field.
 */
const currentHash = (key: string): Found => {
  const isTestScript = key.endsWith(`/package.json${SCRIPTS_TEST_SUFFIX}`);
  const path = isTestScript ? key.slice(0, -SCRIPTS_TEST_SUFFIX.length) : key;
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(REPO, path));
  } catch (error) {
    return { absent: `${key}: ${path} cannot be read (${String(error)})` };
  }
  if (!isTestScript) return { sha256: sha256(bytes) };
  let json: unknown;
  try {
    json = JSON.parse(bytes.toString("utf8"));
  } catch {
    return { absent: `${key}: ${path} is not valid JSON` };
  }
  const parsed = testScriptSchema.safeParse(json);
  if (!parsed.success) return { absent: `${key}: ${path} has no scripts.test value` };
  return { sha256: sha256(parsed.data.scripts.test) };
};

describe("the committed Manifest of this repository", () => {
  it("2.3 trickortest.manifest.json exists at the repository root and parses with manifestSchema", () => {
    expect(readManifest().schemaVersion).toBe(1);
  });

  it("2.18 every path that the Manifest lists exists in the repository", () => {
    const absent = Object.keys(readManifest().entries)
      .map(currentHash)
      .flatMap((found) => ("absent" in found ? [found.absent] : []));
    expect(absent).toEqual([]);
  });

  it("2.18 every path that the Manifest lists has the SHA-256 that it records, so a clone can fill its Store (2.9)", () => {
    const differing = Object.entries(readManifest().entries).flatMap(([key, recorded]) => {
      const found = currentHash(key);
      if (!("sha256" in found) || found.sha256 === recorded) return [];
      return [`${key}: the Manifest records ${recorded}, the repository has ${found.sha256}`];
    });
    expect(differing).toEqual([]);
  });
});
