// The type of the one export of the Launcher, so that its tests type-check.

/** The exit code of the hook command: 0 and 2 of the two PreToolUse hooks, else 0 (13.6). */
export declare const mapExitCode: (name: string, code: number) => number;
