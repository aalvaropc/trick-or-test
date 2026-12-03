// The SHA-256 of the sorted paths and bytes of a folder (mcp-server Property 4). A missing folder
// hashes as empty. Tests import it and never edit it.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join } from "node:path";

/** Every entry below `root`, relative and sorted, as `<path> <kind> <content>` lines. */
const entries = (root: string): string[] => {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${prefix}${entry.name}`;
      const full = join(dir, entry.name);
      if (entry.isSymbolicLink()) out.push(`${path} link ${readlinkSync(full)}`);
      else if (entry.isDirectory()) {
        out.push(`${path} dir`);
        walk(full, `${path}/`);
      } else {
        out.push(`${path} file ${createHash("sha256").update(readFileSync(full)).digest("hex")}`);
      }
    }
  };
  if (existsSync(root)) walk(root, "");
  return out.sort();
};

export const treeHash = (root: string): string =>
  createHash("sha256").update(entries(root).join("\n")).digest("hex");

/** The relative paths of the files below `root`, sorted. */
export const treeFiles = (root: string): string[] =>
  entries(root)
    .filter((line) => line.includes(" file "))
    .map((line) => line.slice(0, line.indexOf(" file ")));
