#!/usr/bin/env node
// The MCP server `trickortest` (mcp-server Requirement 1): the only module of the engine that
// imports the MCP SDK. It lists the four Tools and calls their handlers with the raw arguments, so
// that each handler answers bad arguments with its own Guiding_Error (Requirement 4.1). It uses
// the stdio transport; standard output carries MCP messages only.
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createServerContext, type ServerContext } from "./context.js";
import { guidingError, type ToolResult } from "./response.js";
import {
  isToolName,
  parseServerArgs,
  TOOL_NAMES,
  type ToolName,
  toolInputJsonSchema,
} from "./schemas.js";
import { TOOL_DESCRIPTIONS } from "./texts.js";
import { flagTestConflict } from "./tools/flag-test-conflict.js";
import { listSurvivors } from "./tools/list-survivors.js";
import { runMutants } from "./tools/run-mutants.js";
import { showMutant } from "./tools/show-mutant.js";

type Handler = (raw: unknown, ctx: ServerContext) => Promise<ToolResult>;

const HANDLERS: Readonly<Record<ToolName, Handler>> = {
  run_mutants: runMutants,
  list_survivors: listSurvivors,
  show_mutant: showMutant,
  flag_test_conflict: flagTestConflict,
};

/** The annotations of Requirement 2.6. */
const ANNOTATIONS: Readonly<Record<ToolName, Record<string, boolean>>> = {
  run_mutants: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  list_survivors: { readOnlyHint: true, openWorldHint: false },
  show_mutant: { readOnlyHint: true, openWorldHint: false },
  flag_test_conflict: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
};

const engineVersion = (): string => {
  try {
    const raw = readFileSync(new URL("../../package.json", import.meta.url), "utf8");
    const version = (JSON.parse(raw) as { version?: unknown }).version;
    return typeof version === "string" ? version : "0.0.0";
  } catch {
    return "0.0.0";
  }
};

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const toCallResult = (result: ToolResult) => ({
  content: [{ type: "text" as const, text: result.text }],
  structuredContent: result.structured,
  isError: result.isError,
});

/** The server of one context; `connect` it to a transport. */
export const createMcpServer = (ctx: ServerContext): Server => {
  const server = new Server(
    { name: "trickortest", version: engineVersion() },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOL_NAMES.map((name) => ({
      name,
      description: TOOL_DESCRIPTIONS[name],
      inputSchema: toolInputJsonSchema(name) as {
        type: "object";
        properties?: Record<string, object>;
      },
      annotations: ANNOTATIONS[name],
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name } = request.params;
    if (!isToolName(name)) {
      return toCallResult(
        guidingError(
          "invalid-arguments",
          `Unknown tool '${name}'. The tools are run_mutants, list_survivors, show_mutant and flag_test_conflict.`,
          { field: "name", next: "Call one of the four tools of the trickortest server." },
        ),
      );
    }
    try {
      return toCallResult(await HANDLERS[name](request.params.arguments, ctx));
    } catch (error) {
      // 4.5: a fault of the server never reaches the SDK as an exception.
      ctx.log(error instanceof Error && error.stack !== undefined ? error.stack : messageOf(error));
      return toCallResult(
        guidingError(
          "internal-error",
          `The server failed while it ran ${name}: ${messageOf(error)}`,
          {
            next: "Tell the user: the trickortest server failed; its error is on its standard error.",
          },
        ),
      );
    }
  });

  return server;
};

/** Parses the arguments, then serves over stdio. Returns the exit code of a refused start. */
export const main = async (argv: readonly string[]): Promise<number | undefined> => {
  const args = parseServerArgs(argv);
  if (!args.ok) {
    process.stderr.write(`${args.error}\n`);
    return 1;
  }
  const ctx = createServerContext({
    serverRoot: process.cwd(),
    ...(args.value.project === undefined ? {} : { project: args.value.project }),
    ...(args.value.spec === undefined ? {} : { spec: args.value.spec }),
  });
  await createMcpServer(ctx).connect(new StdioServerTransport());
  return undefined;
};

const isEntryPoint = (): boolean => {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};

if (isEntryPoint()) {
  const code = await main(process.argv.slice(2));
  if (code !== undefined) process.exitCode = code;
}
