// Reads what the engine wrote and reads: the configuration and the specs of the Target_Project,
// the Run_Files, the Spec_Mutant files, and the modification times behind `stale`
// (mcp-server Requirements 6, 11, 12). Parses every file with the engine's own zod schemas.
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { CONFIG_FILE_NAME, resolveConfigPaths, validateConfig } from "../core/config.js";
import { type MutationTestingReport, mutationReportSchema, verdictSchema } from "../core/report.js";
import { validateSpecMutant } from "../core/spec-mutants.js";
import type { EngineConfig, SpecMutant, Verdict } from "../core/types.js";

export const REQUIREMENTS_FILE = "requirements.md";
const SKIP_FILE = "skipped.json";
/** The folders that the Sandbox skips at any depth (`planSandboxCopy`). */
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set([
  "node_modules",
  ".git",
  ".trickortest",
  ".stryker-tmp",
]);

export interface ProjectInfo {
  readonly root: string;
  /** The configuration with every path resolved against the root. */
  readonly config: EngineConfig;
  /** The test globs as written, relative to the root. */
  readonly testGlobs: readonly string[];
  /** The output folder relative to the root. */
  readonly outputRelative: string;
  /** The spec folders that hold a `requirements.md`, sorted. */
  readonly specs: readonly string[];
  /** The specs that have a folder of Spec_Mutants, sorted. */
  readonly specsWithMutants: readonly string[];
}

export type ProjectRead =
  | { readonly kind: "ok"; readonly info: ProjectInfo }
  | { readonly kind: "not-found" }
  | { readonly kind: "config"; readonly message: string; readonly field?: string };

const listDirs = (path: string): string[] => {
  try {
    return readdirSync(path, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
};

/** The configuration and the specs of a Target_Project, or why there is none. */
export const readProjectInfo = (root: string): ProjectRead => {
  if (!existsSync(root) || !statSync(root).isDirectory()) return { kind: "not-found" };
  const configPath = join(root, CONFIG_FILE_NAME);
  let raw: string | undefined;
  try {
    raw = existsSync(configPath) ? readFileSync(configPath, "utf8") : undefined;
  } catch {
    return { kind: "config", message: `${CONFIG_FILE_NAME}: cannot be read` };
  }
  const validated = validateConfig(raw);
  if (!validated.ok) {
    return {
      kind: "config",
      message: `${CONFIG_FILE_NAME}: ${validated.error.message}`,
      ...(validated.error.field === undefined ? {} : { field: validated.error.field }),
    };
  }
  const config = resolveConfigPaths(validated.value, root);
  if (!existsSync(config.specDir)) return { kind: "not-found" };
  const specs = listDirs(config.specDir).filter((name) =>
    existsSync(join(config.specDir, name, REQUIREMENTS_FILE)),
  );
  const mutantFolders = new Set(listDirs(config.mutantsDir));
  return {
    kind: "ok",
    info: {
      root,
      config,
      testGlobs: validated.value.testGlobs,
      outputRelative: relative(root, config.outputDir).split("\\").join("/"),
      specs,
      specsWithMutants: specs.filter((s) => mutantFolders.has(s)),
    },
  };
};

export type RunFilesRead =
  | { readonly kind: "missing" }
  | {
      readonly kind: "invalid";
      readonly file: string;
      readonly field: string;
      readonly message: string;
    }
  | {
      readonly kind: "ok";
      readonly verdict: Verdict;
      readonly report: MutationTestingReport | undefined;
      readonly verdictMtimeMs: number;
    };

const parseJsonFile = <T>(
  path: string,
  label: string,
  schema: {
    safeParse(
      value: unknown,
    ):
      | { success: true; data: T }
      | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
  },
): { ok: true; value: T } | { ok: false; field: string; message: string } => {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return { ok: false, field: "(file)", message: `${label} is not valid JSON` };
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return { ok: true, value: parsed.data };
  const issue = parsed.error.issues[0];
  const field =
    issue !== undefined && issue.path.length > 0 ? issue.path.map(String).join(".") : "(file)";
  return { ok: false, field, message: `${label}, field ${field}: ${issue?.message ?? "invalid"}` };
};

/** The Verdict_File and the Mutation_Report of the output folder, parsed with the engine's schemas. */
export const readRunFiles = (info: ProjectInfo): RunFilesRead => {
  const verdictPath = join(info.config.outputDir, "verdict.json");
  if (!existsSync(verdictPath)) return { kind: "missing" };
  const verdictLabel = `${info.outputRelative}/verdict.json`;
  const verdict = parseJsonFile(verdictPath, verdictLabel, verdictSchema);
  if (!verdict.ok) {
    return { kind: "invalid", file: verdictLabel, field: verdict.field, message: verdict.message };
  }
  const reportPath = join(info.config.outputDir, "mutation-report.json");
  let report: MutationTestingReport | undefined;
  if (existsSync(reportPath)) {
    const reportLabel = `${info.outputRelative}/mutation-report.json`;
    const parsed = parseJsonFile(reportPath, reportLabel, mutationReportSchema);
    if (!parsed.ok) {
      return { kind: "invalid", file: reportLabel, field: parsed.field, message: parsed.message };
    }
    report = parsed.value;
  }
  return {
    kind: "ok",
    verdict: verdict.value,
    report,
    verdictMtimeMs: statSync(verdictPath).mtimeMs,
  };
};

/** The valid Spec_Mutant files of a spec; a file that does not validate is left out. */
export const readSpecMutants = (info: ProjectInfo, spec: string): SpecMutant[] => {
  const folder = join(info.config.mutantsDir, spec);
  let names: string[];
  try {
    names = readdirSync(folder)
      .filter((n) => n.endsWith(".json") && n !== SKIP_FILE)
      .sort();
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    try {
      const result = validateSpecMutant(readFileSync(join(folder, name), "utf8"), name);
      return result.ok ? [result.value] : [];
    } catch {
      return [];
    }
  });
};

/** Every file path of the Target_Project outside the skipped folders, relative to it. */
export const projectFiles = (info: ProjectInfo): string[] => {
  const out: string[] = [];
  const output = info.outputRelative;
  const walk = (dir: string, prefix: string): void => {
    let entries: import("node:fs").Dirent[];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = `${prefix}${entry.name}`;
      if (SKIPPED_FOLDERS.has(entry.name) || path === output) continue;
      if (entry.isDirectory()) walk(join(dir, entry.name), `${path}/`);
      else if (entry.isFile()) out.push(path);
    }
  };
  walk(info.root, "");
  return out.sort();
};

/** The modification times of the Input_Files: the project's files and the spec's requirements. */
export const inputMtimes = (info: ProjectInfo, spec: string | undefined): number[] => {
  const times = projectFiles(info).flatMap((path) => {
    try {
      return [lstatSync(join(info.root, path)).mtimeMs];
    } catch {
      return [];
    }
  });
  if (spec !== undefined) {
    try {
      times.push(statSync(join(info.config.specDir, spec, REQUIREMENTS_FILE)).mtimeMs);
    } catch {
      // A missing requirements file leaves no time.
    }
  }
  return times;
};
