import type { VerdictWitness } from "trick-or-test/report";

// Task 4.1 moves these link types to `loader/story.ts`.
export type LineLink = { text: string; path: string; line: number; lineText: string };
export type PathLink = { text: string; path: string };
export type CommitLink = { text: string; commit: string };
export type LinkEntry = LineLink | PathLink | CommitLink;

export type HoleValues = { witness?: VerdictWitness; promises: number; line?: number };
export type RepoRef = { address: string; branch: string };

const HOLE = /\{\{([^{}]*)\}\}/g;
const MAX_LINE = 1_000_000;

const isPlainValue = (v: unknown): v is string | number =>
  typeof v === "string" || (typeof v === "number" && Number.isFinite(v));

const walk = (root: unknown, path: readonly string[]): unknown => {
  let cur: unknown = root;
  for (const key of path) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9][0-9]*)$/.test(key)) return undefined;
      cur = cur[Number(key)];
    } else if (typeof cur === "object" && cur !== null) {
      if (!Object.hasOwn(cur, key)) return undefined;
      cur = (cur as Record<string, unknown>)[key];
    } else {
      return undefined;
    }
  }
  return cur;
};

const holeValue = (hole: string, v: HoleValues): string | number | undefined => {
  const [root, ...path] = hole.split(".");
  if (path.some((segment) => segment === "")) return undefined;
  let value: unknown;
  switch (root) {
    case "promises":
      value = path.length === 0 ? v.promises : undefined;
      break;
    case "line":
      value = path.length === 0 ? v.line : undefined;
      break;
    case "input":
      value = v.witness === undefined ? undefined : walk(v.witness.args, path);
      break;
    case "spec": {
      const w = v.witness;
      value = w === undefined || !("expected" in w) ? undefined : walk(w.expected, path);
      break;
    }
    case "bug": {
      const outcome = v.witness?.mutatedOutcome;
      value = outcome?.kind === "value" ? walk(outcome.value, path) : undefined;
      break;
    }
    default:
      value = undefined;
  }
  return isPlainValue(value) ? value : undefined;
};

export function fillHoles(template: string, v: HoleValues): string | undefined {
  let missing = false;
  const filled = template.replace(HOLE, (_match, hole: string) => {
    const value = holeValue(hole, v);
    if (value === undefined) {
      missing = true;
      return "";
    }
    return String(value);
  });
  if (missing || filled.includes("{{")) return undefined;
  return filled;
}

const isAbsolute = (address: string): boolean => {
  if (!URL.canParse(address)) return false;
  const { protocol } = new URL(address);
  return protocol === "http:" || protocol === "https:";
};

const safePath = (path: string): boolean =>
  path !== "" && !path.startsWith("/") && !path.split("/").includes("..");

export function buildRepoLink(ref: RepoRef, link: LinkEntry): string | undefined {
  if (!isAbsolute(ref.address)) return undefined;
  if ("commit" in link) {
    return /^[0-9a-fA-F]{40}$/.test(link.commit)
      ? `${ref.address}/commit/${link.commit}`
      : undefined;
  }
  if (!safePath(link.path)) return undefined;
  const base = `${ref.address}/blob/${ref.branch}/${link.path}`;
  if (!("line" in link)) return base;
  const { line } = link;
  if (!Number.isInteger(line) || line < 1 || line > MAX_LINE) return undefined;
  return `${base}#L${line}`;
}
