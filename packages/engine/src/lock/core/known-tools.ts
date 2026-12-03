// The one list of tool names that the Lock knows (agent-guard Requirement 11.6). Names are
// compared by exact equality, never through a hook matcher (Requirement 11.10, Fact 10).

/** The Write_Tools, in the order of the matcher of the Write_Tool hook file (Requirement 13.3). */
export const WRITE_TOOLS = [
  "fs_write",
  "str_replace",
  "fs_append",
  "delete_file",
  "edit_code",
  "smart_relocate",
  "semantic_rename",
] as const;

/** The Shell_Tool. */
export const SHELL_TOOL = "execute_bash";

/** Tools that write nothing: allowed, and never counted as not understood (Requirement 11.11). */
export const READ_ONLY_TOOLS = [
  "read_file",
  "web_fetch",
  "invoke_sub_agent",
  "load_resource",
  "tool_call",
  "tool_load",
  "get_diagnostics",
  "get_process_output",
  "list_processes",
  "remote_web_search",
  "update_session_information",
] as const;

export type WriteTool = (typeof WRITE_TOOLS)[number];

export const KNOWN_TOOLS: readonly string[] = [...WRITE_TOOLS, SHELL_TOOL, ...READ_ONLY_TOOLS];

const writeTools: ReadonlySet<string> = new Set(WRITE_TOOLS);
const readOnlyTools: ReadonlySet<string> = new Set(READ_ONLY_TOOLS);
const knownTools: ReadonlySet<string> = new Set(KNOWN_TOOLS);

export const isWriteTool = (name: string): name is WriteTool => writeTools.has(name);

export const isShellTool = (name: string): boolean => name === SHELL_TOOL;

export const isReadOnlyTool = (name: string): boolean => readOnlyTools.has(name);

export const isKnownTool = (name: string): boolean => knownTools.has(name);

/** The matcher of the Write_Tool hook file. */
export const writeToolMatcher = (): string => WRITE_TOOLS.join("|");
