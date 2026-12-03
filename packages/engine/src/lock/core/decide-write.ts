// Layer 1: the decision on a Write_Tool call (agent-guard Requirement 3, design "Layer 1
// write-tool analysis"). The shell supplies the event, the resolved paths and the current content
// of each Lock_Project's package.json; this module decides from that data only.
import { z } from "zod";
import type { WriteTool } from "./known-tools.js";
import {
  type BlockedCause,
  blockedMessage,
  lockedFileDenial,
  lockFolderDenial,
  ownFileDenial,
} from "./messages.js";
import { categorisePath, type PathView, reportPath } from "./path-category.js";
import { joinPath } from "./posix-path.js";

/** Fields that hold content or prose: never resolved or searched (Requirement 3.1). */
export const CONTENT_FIELDS: readonly string[] = [
  "text",
  "oldStr",
  "newStr",
  "prompt",
  "description",
  "explanation",
];

const MAX_PATH_LENGTH = 4096;

export interface PathCandidate {
  readonly field: string;
  readonly value: string;
  /** The value joined to the cwd of the event and normalised, not yet resolved through links. */
  readonly path: string;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The path candidates of `tool_input` (Requirement 3.1): each non-empty top-level string value
 * outside the content fields that holds no line feed and no NUL byte and has at most 4096
 * characters, in the order of the fields.
 */
export const pathCandidates = (toolInput: unknown, cwd: string): PathCandidate[] => {
  if (!isRecord(toolInput)) return [];
  const candidates: PathCandidate[] = [];
  for (const [field, value] of Object.entries(toolInput)) {
    if (CONTENT_FIELDS.includes(field) || typeof value !== "string") continue;
    if (value === "" || value.length > MAX_PATH_LENGTH) continue;
    if (value.includes("\n") || value.includes("\u0000")) continue;
    candidates.push({ field, value, path: joinPath(cwd, value) });
  }
  return candidates;
};

const packageJsonSchema = z.looseObject({
  scripts: z.looseObject({ test: z.string().optional() }).optional(),
});

export type PackageJsonResult =
  | { readonly kind: "computed"; readonly testScript: string | undefined }
  | { readonly kind: "unknown" };

const UNKNOWN: PackageJsonResult = { kind: "unknown" };

const occurrences = (text: string, part: string): number => text.split(part).length - 1;

/**
 * The `scripts.test` value that a `fs_write` or `str_replace` would leave in a package.json
 * (Requirement 3.5). `unknown` when the result cannot be computed (Requirement 3.7): another tool,
 * an edit that cannot be applied (an absent or empty `oldStr`, or one that occurs more than once
 * without `replace_all`), or a result that does not parse through the package.json schema.
 */
export const resultingPackageJson = (
  tool: WriteTool,
  toolInput: unknown,
  current: string | undefined,
): PackageJsonResult => {
  if (!isRecord(toolInput)) return UNKNOWN;
  let content: string;
  if (tool === "fs_write") {
    if (typeof toolInput.text !== "string") return UNKNOWN;
    content = toolInput.text;
  } else if (tool === "str_replace") {
    const { oldStr, newStr, replace_all: replaceAll } = toolInput;
    if (current === undefined || typeof oldStr !== "string" || typeof newStr !== "string") {
      return UNKNOWN;
    }
    if (replaceAll !== undefined && typeof replaceAll !== "boolean") return UNKNOWN;
    const count = oldStr === "" ? 0 : occurrences(current, oldStr);
    if (count === 0 || (count > 1 && replaceAll !== true)) return UNKNOWN;
    content = current.split(oldStr).join(newStr);
  } else {
    return UNKNOWN;
  }
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return UNKNOWN;
  }
  const parsed = packageJsonSchema.safeParse(json);
  return parsed.success ? { kind: "computed", testScript: parsed.data.scripts?.test } : UNKNOWN;
};

/** The package.json of one Lock_Project, as the shell found it. */
export interface LockPackageJson {
  /** Resolved absolute path. */
  readonly path: string;
  /** Current content, `undefined` when it could not be read. */
  readonly content: string | undefined;
  /** The Manifest hash of its `scripts.test` value, `undefined` when the Manifest has none. */
  readonly manifestHash: string | undefined;
}

export interface WriteContext {
  readonly tool: WriteTool;
  readonly toolInput: unknown;
  /** The `cwd` of the Hook_Event, against which a relative value resolves (Requirement 3.4). */
  readonly cwd: string;
  readonly view: PathView;
  /**
   * Candidate path (as `pathCandidates` gives it) to the path resolved through symbolic links,
   * or `null` when the shell could not resolve it. A candidate without an entry is used as is.
   */
  readonly resolved: ReadonlyMap<string, string | null>;
  readonly blocked: { readonly cause: BlockedCause; readonly paths: readonly string[] } | undefined;
  readonly packageJsons: readonly LockPackageJson[];
  /** SHA-256 of the UTF-8 bytes of a text, as lowercase hex. */
  readonly sha256: (text: string) => string;
}

export type WriteDecision =
  | { readonly kind: "allow" }
  | {
      readonly kind: "deny";
      /** The text for STDERR (Requirement 9.1, 9.4, 9.5, 9.12, 9.13 or 9.15). */
      readonly message: string;
      /** The path for the Lock_Log line, relative to the Lock_Root; `null` for the Blocked_State. */
      readonly path: string | null;
      /** A short statement of the rule, for the Lock_Log line. */
      readonly reason: string;
    }
  | { readonly kind: "not-understood" };

type Denial = { readonly rank: number; readonly path: string; readonly decision: WriteDecision };

const removesTestScript: ReadonlySet<WriteTool> = new Set([
  "delete_file",
  "smart_relocate",
  "semantic_rename",
]);

const packageJsonDenied = (context: WriteContext, packageJson: LockPackageJson): boolean => {
  if (removesTestScript.has(context.tool)) return true;
  const result = resultingPackageJson(context.tool, context.toolInput, packageJson.content);
  if (result.kind === "unknown") return false;
  const hash = result.testScript === undefined ? undefined : context.sha256(result.testScript);
  return hash !== packageJson.manifestHash;
};

const denial = (rank: number, path: string, message: string, reason: string): Denial => ({
  rank,
  path,
  decision: { kind: "deny", message, path, reason },
});

const denialOf = (context: WriteContext, resolved: string): Denial | undefined => {
  const path = reportPath(resolved, context.view.lockRoot);
  const packageJson = context.packageJsons.find((p) => p.path === resolved);
  if (packageJson !== undefined) {
    if (!packageJsonDenied(context, packageJson)) return undefined;
    return denial(2, path, lockedFileDenial(path), "write that can change scripts.test");
  }
  switch (categorisePath(resolved, context.view)) {
    case "lock-folder":
      return denial(0, path, lockFolderDenial(path), "write to the lock folder");
    case "own":
      return denial(1, path, ownFileDenial(path), "write to a file of the lock");
    case "locked":
      return denial(2, path, lockedFileDenial(path), "write to a locked file");
    case "free":
      return undefined;
  }
};

/**
 * Denies a Write_Tool call if and only if some path candidate is protected (Requirement 3.10).
 * The Blocked_State denies first (3.9). A call with no path candidate is not understood (3.11).
 * Among several denied candidates the first in the order lock-folder, own, locked, then ascending
 * path is reported.
 */
export const decideWrite = (context: WriteContext): WriteDecision => {
  if (context.blocked !== undefined) {
    return {
      kind: "deny",
      message: blockedMessage(context.blocked),
      path: null,
      reason: `blocked: ${context.blocked.cause}`,
    };
  }
  const candidates = pathCandidates(context.toolInput, context.cwd);
  if (candidates.length === 0) return { kind: "not-understood" };

  const denials: Denial[] = [];
  for (const candidate of candidates) {
    const resolved = context.resolved.has(candidate.path)
      ? context.resolved.get(candidate.path)
      : candidate.path;
    if (resolved === null || resolved === undefined) continue;
    const denial = denialOf(context, resolved);
    if (denial !== undefined) denials.push(denial);
  }
  denials.sort((a, b) => a.rank - b.rank || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return denials[0]?.decision ?? { kind: "allow" };
};
