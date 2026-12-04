// Where a test that kills a Spec_Mutant could go (mcp-server Requirement 12.7). The server never
// writes it; the agent creates the file. Pure: no `node:` import.

const GLOB_CHARACTERS = /[*?[{]/;

/**
 * The fixed segments at the start of a glob: `test/**\/*.test.ts` gives `test`. Also the Test_Folder
 * of a test glob for `flag_test_conflict` without a run (mcp-server Requirement 13.4).
 */
export const fixedFolder = (glob: string): string => {
  const segments = glob.replace(/^\.\//, "").split("/");
  const fixed: string[] = [];
  for (const segment of segments.slice(0, -1)) {
    if (GLOB_CHARACTERS.test(segment)) break;
    fixed.push(segment);
  }
  return fixed.join("/");
};

/** The first path of `guard-<criterion>`, `guard-<criterion>-<slug>`, `-<n>` that no file has. */
export const suggestTestPath = (input: {
  readonly criterion: string;
  readonly mutantId: string;
  /** The test globs of the configuration, relative to the project root. */
  readonly testGlobs: readonly string[];
  /** The paths of the project's files, relative to the project root. */
  readonly existing: ReadonlySet<string>;
}): string => {
  const first = input.testGlobs[0];
  const folder = first === undefined ? "test" : fixedFolder(first);
  const prefix = `oath-${input.criterion}-`;
  const slug = input.mutantId.startsWith(prefix)
    ? input.mutantId.slice(prefix.length)
    : input.mutantId;
  const at = (name: string): string => (folder === "" ? name : `${folder}/${name}`);
  const candidates = [
    `guard-${input.criterion}.test.ts`,
    `guard-${input.criterion}-${slug}.test.ts`,
  ];
  for (const name of candidates) {
    if (!input.existing.has(at(name))) return at(name);
  }
  for (let n = 2; ; n++) {
    const path = at(`guard-${input.criterion}-${slug}-${n}.test.ts`);
    if (!input.existing.has(path)) return path;
  }
};
