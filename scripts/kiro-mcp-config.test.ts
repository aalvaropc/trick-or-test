import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = join(root, ".kiro", "settings", "mcp.json");

describe(".kiro/settings/mcp.json", () => {
  it("1.4 registers trickortest: node, the built entry point, --project and --spec, no npx, no env", () => {
    const text = readFileSync(configPath, "utf8");
    const config = JSON.parse(text) as {
      mcpServers: Record<string, Record<string, unknown>>;
    };
    expect(Object.keys(config.mcpServers)).toEqual(["trickortest"]);
    expect(config.mcpServers.trickortest).toEqual({
      command: "node",
      args: [
        "packages/engine/dist/mcp/server.js",
        "--project",
        "examples/pricing",
        "--spec",
        "cart-pricing",
      ],
      disabled: false,
      autoApprove: [],
    });
    expect(text).not.toMatch(/\bnpx\b/);
    expect(text).not.toMatch(/"\/|[A-Za-z]:\\/);
  });
});
