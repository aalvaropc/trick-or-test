import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The built entry point; the _Validation: command of the task builds first.
const serverPath = fileURLToPath(new URL("../../dist/mcp/server.js", import.meta.url));

describe("the server entry point", () => {
  it("1.6 an unknown argument: exit code 1, one line on standard error, nothing on standard output", () => {
    expect(existsSync(serverPath), "run npm run build -w trick-or-test first").toBe(true);
    const run = spawnSync(process.execPath, [serverPath, "--verbose"], {
      encoding: "utf8",
      input: "",
      timeout: 20_000,
    });
    expect(run.status).toBe(1);
    expect(run.stdout).toBe("");
    expect(run.stderr).toBe("trickortest: unknown argument --verbose\n");
  });

  it("1.6 an argument without its value: exit code 1 and the line that names it", () => {
    const run = spawnSync(process.execPath, [serverPath, "--project"], {
      encoding: "utf8",
      input: "",
      timeout: 20_000,
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toBe("trickortest: the argument --project needs a value\n");
  });
});
