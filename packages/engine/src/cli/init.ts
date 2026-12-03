// `trick-or-test init` (agents-power Requirement 4): writes the Install_Set of this package into a
// project and never overwrites a file. The plan and the text are pure (core/install-plan.ts); this
// module reads the templates of the package that holds it and writes the files.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { INSTALL_SET, initReport, planInstall, targetPathOf } from "../core/install-plan.js";
import { USAGE_TEXT } from "./args.js";

/** Everything init touches outside the pure core, so that tests can replace a part of it. */
export interface InitDeps {
  readonly cwd: string;
  stdout(text: string): void;
  stderr(text: string): void;
  isDirectory(path: string): Promise<boolean>;
  exists(path: string): Promise<boolean>;
  /** The bytes of a template, by its path under `templates/`. */
  readTemplate(templatePath: string): Promise<Uint8Array>;
  /** Writes a file, creating its folders. */
  writeFile(path: string, bytes: Uint8Array): Promise<void>;
}

/** `templates/` of the package: `../../templates/` from both `src/cli/` and `dist/cli/`. */
const TEMPLATE_FOLDER = fileURLToPath(new URL("../../templates/", import.meta.url));

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const kindOf = async (path: string): Promise<"file" | "folder" | "none"> => {
  try {
    return (await stat(path)).isDirectory() ? "folder" : "file";
  } catch {
    return "none";
  }
};

/** Production dependencies, with any part replaced. */
export const createInitDeps = (overrides: Partial<InitDeps> = {}): InitDeps => ({
  cwd: process.cwd(),
  stdout: (text) => {
    process.stdout.write(text);
  },
  stderr: (text) => {
    process.stderr.write(text);
  },
  isDirectory: async (path) => (await kindOf(path)) === "folder",
  exists: async (path) => (await kindOf(path)) !== "none",
  readTemplate: (templatePath) => readFile(join(TEMPLATE_FOLDER, templatePath)),
  writeFile: async (path, bytes) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes, { flag: "wx" });
  },
  ...overrides,
});

type Parsed = { ok: true; project: string } | { ok: false; message: string };

/** Accepts only `--project <path>` (Requirement 4.5). */
const parseInitArgs = (argv: readonly string[]): Parsed => {
  let project = ".";
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i] as string;
    if (name !== "--project") return { ok: false, message: `Unknown option: ${name}` };
    const value = argv[i + 1];
    if (value === undefined || value === "" || value.startsWith("--")) {
      return { ok: false, message: `Missing value for option ${name}` };
    }
    project = value;
  }
  return { ok: true, project };
};

/** Runs init and returns the exit code. */
export async function runInit(argv: readonly string[], deps: InitDeps): Promise<number> {
  const parsed = parseInitArgs(argv);
  if (!parsed.ok) {
    deps.stderr(`${parsed.message}\n\n${USAGE_TEXT}`);
    return 1;
  }
  const root = resolve(deps.cwd, parsed.project);
  if (!(await deps.isDirectory(root))) {
    deps.stderr(`The project folder does not exist: ${parsed.project}\n`);
    return 1;
  }

  const existing = new Set<string>();
  for (const templatePath of INSTALL_SET) {
    const target = targetPathOf(templatePath);
    if (await deps.exists(join(root, target))) existing.add(target);
  }
  const plan = planInstall(existing);

  for (const templatePath of INSTALL_SET) {
    const target = targetPathOf(templatePath);
    if (!plan.write.includes(target)) continue;
    try {
      await deps.writeFile(join(root, target), await deps.readTemplate(templatePath));
    } catch (error) {
      deps.stderr(`Cannot write ${target}: ${messageOf(error)}\n`);
      return 1;
    }
  }
  deps.stdout(initReport(plan));
  return 0;
}
