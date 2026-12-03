import { createHash } from "node:crypto";
import {
  chmodSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  fileFact,
  readLockConfig,
  sha256Hex,
  writeFileAtomic,
} from "../../../src/lock/shell/fs-io.js";
import { makeTempDir, removeTempDir } from "../../helpers/lock-temp-dir.js";

// SHA-256 of the three bytes "abc" (FIPS 180-2, appendix B.1).
const ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

let root: string;

beforeEach(() => {
  root = makeTempDir("lock-fs-io");
});

afterEach(() => {
  chmodSync(root, 0o755);
  removeTempDir(root);
});

describe("sha256Hex", () => {
  it("5.7 hashes bytes and text as lowercase hex", () => {
    expect(sha256Hex("abc")).toBe(ABC);
    expect(sha256Hex(new Uint8Array([0x61, 0x62, 0x63]))).toBe(ABC);
  });
});

describe("fileFact", () => {
  it("5.8 a regular file is a file with the hash of its bytes", () => {
    writeFileSync(join(root, "a.txt"), "abc");
    expect(fileFact(join(root, "a.txt"))).toEqual({ kind: "file", sha256: ABC });
  });

  it("5.8 a symbolic link is a link, not the file it points to, even when the target exists", () => {
    writeFileSync(join(root, "a.txt"), "abc");
    symlinkSync("a.txt", join(root, "link.txt"));
    const linkHash = createHash("sha256").update("a.txt").digest("hex");
    expect(fileFact(join(root, "link.txt"))).toEqual({ kind: "symlink", sha256: linkHash });
  });

  it("5.8 a directory is a directory, with a hash that depends on its content", () => {
    for (const name of ["d1", "d2", "d3"]) {
      mkdirSync(join(root, name, "sub"), { recursive: true });
      writeFileSync(join(root, name, "sub", "x.txt"), name === "d3" ? "other" : "same");
    }
    const d1 = fileFact(join(root, "d1"));
    const d2 = fileFact(join(root, "d2"));
    const d3 = fileFact(join(root, "d3"));
    expect(d1.kind).toBe("directory");
    expect(d1).toEqual(d2);
    expect(d3.kind).toBe("directory");
    expect(d3).not.toEqual(d1);
    if (d1.kind === "directory") expect(d1.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("5.4 a path that does not exist is missing", () => {
    expect(fileFact(join(root, "gone.txt"))).toEqual({ kind: "missing" });
    writeFileSync(join(root, "plain"), "x");
    expect(fileFact(join(root, "plain", "below.txt"))).toEqual({ kind: "missing" });
  });

  it("6.8 a file that cannot be read is unreadable", () => {
    mkdirSync(join(root, "closed"));
    writeFileSync(join(root, "closed", "a.txt"), "abc");
    chmodSync(join(root, "closed", "a.txt"), 0o000);
    try {
      expect(fileFact(join(root, "closed", "a.txt"))).toEqual({ kind: "unreadable" });
    } finally {
      chmodSync(join(root, "closed", "a.txt"), 0o644);
    }
  });
});

describe("readLockConfig", () => {
  it("1.9 a missing Lock_Config is reported as missing, and nothing is written", () => {
    expect(readLockConfig(root)).toEqual({ kind: "missing" });
    expect(readdirSync(root)).toEqual([]);
  });

  it("1.1 a valid Lock_Config is read with the defaults of its schema", () => {
    writeFileSync(
      join(root, "trickortest.lock.json"),
      JSON.stringify({ schemaVersion: 1, projects: [{ path: "examples/pricing" }] }),
    );
    expect(readLockConfig(root)).toEqual({
      kind: "ok",
      config: {
        schemaVersion: 1,
        projects: [{ path: "examples/pricing", testFolders: ["test"], files: [] }],
      },
    });
  });

  it("1.10 a Lock_Config that does not match its schema is not understood, with a message that names the file and the field", () => {
    writeFileSync(
      join(root, "trickortest.lock.json"),
      JSON.stringify({ schemaVersion: 1, projects: [{ path: 5 }] }),
    );
    const read = readLockConfig(root);
    expect(read.kind).toBe("not-understood");
    if (read.kind !== "not-understood") return;
    expect(read.message).toContain("trickortest.lock.json");
    expect(read.message).toContain("projects.0.path");
    expect(read.message.length).toBeLessThanOrEqual(200);
  });

  it("1.10 a Lock_Config that is not JSON is not understood, with a message that names the file", () => {
    writeFileSync(join(root, "trickortest.lock.json"), "{ not json");
    const read = readLockConfig(root);
    expect(read.kind).toBe("not-understood");
    if (read.kind === "not-understood") expect(read.message).toContain("trickortest.lock.json");
  });
});

describe("writeFileAtomic", () => {
  it("5.7 writes exactly the bytes, creates the folders and leaves no temporary file", () => {
    const bytes = new Uint8Array([0, 1, 2, 255, 10]);
    expect(writeFileAtomic(join(root, "a", "b", "c.bin"), bytes)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(new Uint8Array(readFileSync(join(root, "a", "b", "c.bin")))).toEqual(bytes);
    expect(readdirSync(join(root, "a", "b"))).toEqual(["c.bin"]);
  });

  it("5.7 replaces a file that exists", () => {
    writeFileSync(join(root, "c.txt"), "old content");
    expect(writeFileAtomic(join(root, "c.txt"), "new").ok).toBe(true);
    expect(readFileSync(join(root, "c.txt"), "utf8")).toBe("new");
  });

  it("5.15 a write that fails returns a failure instead of throwing", () => {
    writeFileSync(join(root, "plain"), "x");
    const result = writeFileAtomic(join(root, "plain", "c.txt"), "y");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("c.txt");
  });
});
