// The Install_Set and the plan of `trick-or-test init` (agents-power Requirements 3 and 4). Pure:
// it decides which Target_Paths to write and which to skip, and builds the text that init prints.

/** The template files of `templates/`, in the order in which init writes them (Requirement 3.1). */
export const INSTALL_SET: readonly string[] = [
  "kiro/agents/smith.md",
  "kiro/agents/hunter.md",
  "kiro/steering/no-fake-tests.md",
  "kiro/steering/mutant-patches.md",
  "kiro/hooks/lock-notice.json",
  "kiro/hooks/lock-post.json",
  "kiro/hooks/lock-pre-shell.json",
  "kiro/hooks/lock-pre-write.json",
  "kiro/hooks/lock-stop.json",
  "kiro/settings/mcp.json",
  "trickortest.lock.json",
];

const MCP_TARGET = ".kiro/settings/mcp.json";

/** The Target_Path of a template: a leading `kiro/` becomes `.kiro/`. */
export const targetPathOf = (templatePath: string): string =>
  templatePath.startsWith("kiro/") ? `.${templatePath}` : templatePath;

/** The Target_Paths to write and to skip, each in the order of the Install_Set. */
export interface InstallPlan {
  readonly write: readonly string[];
  readonly skip: readonly string[];
}

/** Writes the Target_Paths that do not exist and skips the ones that do (Requirements 4.1, 4.2). */
export const planInstall = (existing: ReadonlySet<string>): InstallPlan => {
  const targets = INSTALL_SET.map(targetPathOf);
  return {
    write: targets.filter((path) => !existing.has(path)),
    skip: targets.filter((path) => existing.has(path)),
  };
};

/** The next steps after init (Requirement 4.4). */
export const nextSteps = (plan: InstallPlan): string => {
  const lines = [
    "Next steps:",
    "  1. Add this script to the package.json of the project, then run it yourself in a terminal (never from an agent) after your tests are committed:",
    '     "lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"',
    "  2. Keep your spec in .kiro/specs/<name>/requirements.md.",
  ];
  if (plan.skip.includes(MCP_TARGET)) {
    lines.push(
      `  3. Add the server trickortest to ${MCP_TARGET}: {"command": "node", "args": ["node_modules/trick-or-test/dist/mcp/server.js", "--project", "."], "disabled": false, "autoApprove": []}`,
    );
  }
  return `${lines.join("\n")}\n`;
};

const listed = (paths: readonly string[]): string[] =>
  paths.length === 0 ? ["  (none)"] : paths.map((path) => `  ${path}`);

/** What init prints: the written paths, the skipped ones, then the next steps (Requirement 4.3). */
export const initReport = (plan: InstallPlan): string =>
  [
    "Wrote:",
    ...listed(plan.write),
    "Skipped (already there):",
    ...listed(plan.skip),
    "",
    nextSteps(plan),
  ].join("\n");
