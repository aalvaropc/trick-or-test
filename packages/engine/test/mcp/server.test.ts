import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { createServerContext, type ServerContext } from "../../src/mcp/context.js";
import { createMcpServer } from "../../src/mcp/server.js";
import { createMcpDecoy, type McpDecoy } from "../helpers/mcp-decoy.js";
import { report74, verdict74 } from "../helpers/run-files-7-4.js";

let decoy: McpDecoy;
let client: Client | undefined;
afterEach(async () => {
  await client?.close();
  client = undefined;
  decoy.remove();
});

const connect = async (ctx: ServerContext): Promise<Client> => {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer(ctx);
  await server.connect(serverSide);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
};

const setup = (options: { project?: string; runAudit?: ServerContext["runAudit"] } = {}) => {
  decoy = createMcpDecoy();
  decoy.writeRunFiles({ verdict: verdict74, report: report74 });
  decoy.touch("reports/verdict.json", Date.now() + 60_000);
  const logged: string[] = [];
  const ctx = createServerContext({
    serverRoot: decoy.root,
    project: options.project ?? "app",
    spec: "demo",
    log: (line) => logged.push(line),
    ...(options.runAudit === undefined ? {} : { runAudit: options.runAudit }),
  });
  return { ctx, logged };
};

describe("the MCP server", () => {
  it("1.1 2.6 2.7 tools/list gives the four Tools with descriptions, schemas and annotations", async () => {
    const c = await connect(setup().ctx);
    const { tools } = await c.listTools();
    expect(tools.map((t) => t.name)).toEqual([
      "run_mutants",
      "list_survivors",
      "show_mutant",
      "flag_test_conflict",
    ]);
    for (const tool of tools) {
      expect((tool.description ?? "").length, tool.name).toBeGreaterThan(0);
      expect((tool.description ?? "").length, tool.name).toBeLessThanOrEqual(400);
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.annotations?.openWorldHint, tool.name).toBe(false);
    }
    const byName = Object.fromEntries(tools.map((t) => [t.name, t.annotations]));
    expect(byName.list_survivors).toMatchObject({ readOnlyHint: true });
    expect(byName.show_mutant).toMatchObject({ readOnlyHint: true });
    expect(byName.run_mutants).toMatchObject({ readOnlyHint: false, destructiveHint: false });
    expect(byName.flag_test_conflict).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    });
    const run = tools.find((t) => t.name === "run_mutants");
    expect(Object.keys(run?.inputSchema.properties ?? {})).toEqual(["spec", "scope", "since"]);
  });

  it("2.1 a call gives structuredContent and exactly one text item of one line", async () => {
    const c = await connect(setup().ctx);
    const result = await c.callTool({ name: "list_survivors", arguments: { kind: "promise" } });
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toMatchObject({ kind: "promise", total: 1 });
    const content = result.content as { type: string; text: string }[];
    expect(content).toHaveLength(1);
    expect(content[0]?.type).toBe("text");
    expect(content[0]?.text).not.toContain("\n");
  });

  it("4.1 bad arguments give isError and invalid-arguments from the handler, not from the SDK", async () => {
    const c = await connect(setup().ctx);
    const result = await c.callTool({ name: "list_survivors", arguments: { limit: 99 } });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: { code: "invalid-arguments", field: "limit" },
      example: { tool: "list_survivors", args: { kind: "promise", limit: 10 } },
    });
  });

  it("4.1 an unknown Tool name gives invalid-arguments with the four names", async () => {
    const c = await connect(setup().ctx);
    const result = await c.callTool({ name: "write_test", arguments: {} });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        code: "invalid-arguments",
        message:
          "Unknown tool 'write_test'. The tools are run_mutants, list_survivors, show_mutant and flag_test_conflict.",
      },
    });
  });

  it("4.5 a handler that throws gives internal-error and writes the stack to standard error", async () => {
    const { ctx, logged } = setup({
      runAudit: async () => {
        throw new Error("boom in the audit");
      },
    });
    const c = await connect(ctx);
    const result = await c.callTool({ name: "run_mutants", arguments: {} });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        code: "internal-error",
        message: "The server failed while it ran run_mutants: boom in the audit",
      },
      next: "Tell the user: the trickortest server failed; its error is on its standard error.",
    });
    expect(logged.join("\n")).toContain("boom in the audit");
  });

  it("1.5 a missing project answers project-not-found and the server stays up", async () => {
    const c = await connect(setup({ project: "nowhere" }).ctx);
    const first = await c.callTool({ name: "run_mutants", arguments: {} });
    expect(first.structuredContent).toMatchObject({ error: { code: "project-not-found" } });
    const second = await c.callTool({ name: "list_survivors", arguments: {} });
    expect(second.structuredContent).toMatchObject({ error: { code: "project-not-found" } });
  });
});
