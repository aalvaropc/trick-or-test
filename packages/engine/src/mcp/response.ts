// The shape of every Tool_Response of the MCP server (mcp-server Requirements 2 to 4): structured
// content that ends with `next`, one Text_Line, the Budget, the List_Caps and the Guiding_Errors.
// Pure: no `node:` import, and no import of the MCP SDK.
import { cutText } from "../core/cut-text.js";

/** The Budget of one Tool_Response, as a Token_Estimate. */
export const BUDGET = 700;
export const TEXT_LINE_MAX = 400;
export const NEXT_MAX = 300;

export type Structured = Record<string, unknown>;

/** What a Tool handler returns; `server.ts` maps it to an MCP result. */
export interface ToolResult {
  readonly structured: Structured;
  readonly text: string;
  readonly isError: boolean;
}

/** Characters of the JSON text, divided by 4 and rounded up. */
export const tokenEstimate = (structured: Structured): number =>
  Math.ceil(JSON.stringify(structured).length / 4);

/** The same object with `next` moved to the last key. */
const nextLast = (structured: Structured): Structured => {
  const { next, ...rest } = structured;
  return { ...rest, next };
};

/** A Tool_Response; a missing or long `next` or a bad Text_Line is a bug and throws. */
export const toolResult = (structured: Structured, text: string, isError = false): ToolResult => {
  const next = structured.next;
  if (typeof next !== "string" || next.length === 0 || next.length > NEXT_MAX) {
    throw new Error(`a Tool_Response needs a next of 1 to ${NEXT_MAX} characters`);
  }
  if (text.includes("\n") || text.includes("\r") || text.length > TEXT_LINE_MAX) {
    throw new Error(`a Text_Line is one line of at most ${TEXT_LINE_MAX} characters`);
  }
  return { structured: nextLast(structured), text, isError };
};

/** `<summary> Next: <next>`, with the summary cut so that the line fits and the next stays whole. */
export const textLine = (summary: string, next: string): string => {
  const tail = ` Next: ${next}`;
  const flat = summary.replace(/[\r\n]+/g, " ");
  return `${cutText(flat, Math.max(0, TEXT_LINE_MAX - tail.length))}${tail}`;
};

/** The first `cap` entries of a list, and whether some were left out (Requirement 3.2). */
export const capList = <T>(list: readonly T[], cap: number): { items: T[]; cut: boolean } => ({
  items: list.slice(0, cap),
  cut: list.length > cap,
});

/** Removes one thing from the response, or returns undefined when it has nothing left to remove. */
export type Dropper = (structured: Structured) => Structured | undefined;

const withTruncated = (structured: Structured): Structured => {
  const { next, truncated: _old, ...rest } = structured;
  return { ...rest, truncated: true, next };
};

/**
 * Applies the droppers in their order while the response passes the Budget, and marks it
 * `truncated` when a dropper removed something or when an earlier List_Cap cut a list.
 */
export const fitToBudget = (
  structured: Structured,
  droppers: readonly Dropper[],
  options: { readonly cut?: boolean; readonly budget?: number } = {},
): { structured: Structured; truncated: boolean } => {
  const budget = options.budget ?? BUDGET;
  let current = nextLast(structured);
  let truncated = options.cut ?? false;
  let index = 0;
  while (index < droppers.length && tokenEstimate(withTruncated(current)) > budget) {
    const dropped = (droppers[index] as Dropper)(current);
    if (dropped === undefined) index += 1;
    else {
      current = dropped;
      truncated = true;
    }
  }
  return { structured: truncated ? withTruncated(current) : current, truncated };
};

export const ERROR_CODES = [
  "invalid-arguments",
  "project-not-found",
  "unknown-spec",
  "unknown-mutant",
  "unknown-criterion",
  "unknown-test",
  "no-run",
  "busy",
  "locked-files-changed",
  "baseline-failed",
  "timed-out",
  "engine-failed",
  "run-files-invalid",
  "internal-error",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ToolCall {
  readonly tool: string;
  readonly args: Structured;
}

/** A Guiding_Error: what was wrong, a correct call when there is one, and the Next_Step. */
export const guidingError = (
  code: ErrorCode,
  message: string,
  options: {
    readonly field?: string;
    readonly example?: ToolCall;
    readonly extra?: Structured;
    readonly next: string;
  },
): ToolResult =>
  toolResult(
    {
      error: { code, message, ...(options.field === undefined ? {} : { field: options.field }) },
      ...(options.example === undefined ? {} : { example: options.example }),
      ...options.extra,
      next: options.next,
    },
    textLine(`${code}: ${message}`, options.next),
    true,
  );
