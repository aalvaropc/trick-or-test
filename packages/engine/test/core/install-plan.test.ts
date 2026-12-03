import { describe, expect, it } from "vitest";
import { initReport, nextSteps, planInstall, targetPathOf } from "../../src/core/install-plan.js";

const TARGETS = [
  ".kiro/agents/smith.md",
  ".kiro/agents/hunter.md",
  ".kiro/steering/no-fake-tests.md",
  ".kiro/steering/mutant-patches.md",
  ".kiro/hooks/lock-notice.json",
  ".kiro/hooks/lock-post.json",
  ".kiro/hooks/lock-pre-shell.json",
  ".kiro/hooks/lock-pre-write.json",
  ".kiro/hooks/lock-stop.json",
  ".kiro/settings/mcp.json",
  "trickortest.lock.json",
];

const STEPS_WITHOUT_MCP = `Next steps:
  1. Add this script to the package.json of the project, then run it yourself in a terminal (never from an agent) after your tests are committed:
     "lock:refresh": "node node_modules/trick-or-test/dist/hooks/lock-refresh.js"
  2. Keep your spec in .kiro/specs/<name>/requirements.md.
`;

const MCP_STEP = `  3. Add the server trickortest to .kiro/settings/mcp.json: {"command": "node", "args": ["node_modules/trick-or-test/dist/mcp/server.js", "--project", "."], "disabled": false, "autoApprove": []}
`;

describe("targetPathOf", () => {
  it("4.1 maps a leading kiro/ to .kiro/ and leaves any other path as it is", () => {
    expect(targetPathOf("kiro/agents/smith.md")).toBe(".kiro/agents/smith.md");
    expect(targetPathOf("trickortest.lock.json")).toBe("trickortest.lock.json");
    expect(targetPathOf("src/kiro/x.ts")).toBe("src/kiro/x.ts");
  });
});

describe("planInstall", () => {
  it("4.1 writes every file of the Install_Set into an empty project, in order", () => {
    expect(planInstall(new Set())).toEqual({ write: TARGETS, skip: [] });
  });

  it("4.2 skips the files that exist and writes the others", () => {
    const plan = planInstall(
      new Set([".kiro/settings/mcp.json", ".kiro/agents/smith.md", "README.md"]),
    );
    expect(plan.skip).toEqual([".kiro/agents/smith.md", ".kiro/settings/mcp.json"]);
    expect(plan.write).toEqual(
      TARGETS.filter(
        (path) => path !== ".kiro/agents/smith.md" && path !== ".kiro/settings/mcp.json",
      ),
    );
  });

  it("4.2 skips everything in a project that already has every file", () => {
    expect(planInstall(new Set(TARGETS))).toEqual({ write: [], skip: TARGETS });
  });
});

describe("nextSteps", () => {
  it("4.4 names the refresh script and the spec folder when the MCP registration was written", () => {
    expect(nextSteps({ write: TARGETS, skip: [] })).toBe(STEPS_WITHOUT_MCP);
  });

  it("4.4 adds the server entry when .kiro/settings/mcp.json was skipped", () => {
    expect(nextSteps({ write: [], skip: [".kiro/settings/mcp.json"] })).toBe(
      `${STEPS_WITHOUT_MCP}${MCP_STEP}`,
    );
  });
});

describe("initReport", () => {
  it("4.3 lists the written paths, then the skipped ones, then the next steps", () => {
    expect(
      initReport({
        write: [".kiro/agents/smith.md", "trickortest.lock.json"],
        skip: [".kiro/settings/mcp.json"],
      }),
    ).toBe(
      `Wrote:
  .kiro/agents/smith.md
  trickortest.lock.json
Skipped (already there):
  .kiro/settings/mcp.json

${STEPS_WITHOUT_MCP}${MCP_STEP}`,
    );
  });

  it("4.3 says none for an empty list", () => {
    expect(initReport({ write: [], skip: TARGETS.slice(0, 1) })).toBe(
      `Wrote:
  (none)
Skipped (already there):
  .kiro/agents/smith.md

${STEPS_WITHOUT_MCP}`,
    );
    expect(
      initReport({ write: TARGETS.slice(0, 1), skip: [] })
        .split("\n")
        .slice(0, 4),
    ).toEqual(["Wrote:", "  .kiro/agents/smith.md", "Skipped (already there):", "  (none)"]);
  });
});
