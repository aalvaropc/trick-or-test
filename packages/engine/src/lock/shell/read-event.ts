// Reads a Hook_Event from STDIN (agent-guard Requirement 11.1, 11.5, 11.9, 10.12). The event is
// untrusted: it is decoded as UTF-8 and parsed with the zod schema of its trigger. The schemas
// hold the measured fields and ignore unknown extra fields.
import { z } from "zod";
import { isAbsolutePath } from "../core/posix-path.js";
import { err, ok, type Result } from "../core/result.js";

const common = {
  session_id: z.string().min(1),
  cwd: z.string().refine(isAbsolutePath, "expected an absolute path"),
};

export const preToolUseEventSchema = z.object({
  ...common,
  hook_event_name: z.literal("PreToolUse"),
  tool_name: z.string(),
  // Missing or not an object: the Entry_Point decides that the call is not understood (3.11).
  tool_input: z.unknown().optional(),
});

export const postToolUseEventSchema = z.object({
  ...common,
  hook_event_name: z.literal("PostToolUse"),
  tool_name: z.string(),
  tool_input: z.unknown().optional(),
  tool_response: z.unknown().optional(),
});

export const userPromptSubmitEventSchema = z.object({
  ...common,
  hook_event_name: z.literal("UserPromptSubmit"),
  prompt: z.string(),
});

export const stopEventSchema = z.object({
  ...common,
  hook_event_name: z.literal("Stop"),
});

export type PreToolUseEvent = z.output<typeof preToolUseEventSchema>;
export type PostToolUseEvent = z.output<typeof postToolUseEventSchema>;
export type UserPromptSubmitEvent = z.output<typeof userPromptSubmitEventSchema>;
export type StopEvent = z.output<typeof stopEventSchema>;

/** The longest reason that a Lock_Log line holds (Requirement 10.5). */
const MAX_REASON = 200;

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

/**
 * The event on STDIN, or the reason why it is not understood: empty STDIN (11.9), bytes that are
 * not UTF-8 or not JSON, or JSON that does not match the schema (11.1). The reason is one line of
 * at most 200 characters, so that it fits the `reason` of an `event-not-understood` line.
 */
export const readEvent = <S extends z.ZodType>(
  stdin: Uint8Array,
  schema: S,
): Result<z.output<S>, string> => {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(stdin);
  } catch {
    return err("the event is not valid UTF-8");
  }
  if (text.trim() === "") return err("the event is empty");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return err("the event is not JSON");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path.join(".") || "(event)";
    const reason = `the event does not match its schema at ${field}: ${issue?.message ?? ""}`;
    return err(oneLine(reason).slice(0, MAX_REASON));
  }
  return ok(parsed.data);
};

/** The session id for the Lock_Log line: `""` when the event was not understood (10.12). */
export const sessionIdOf = (read: Result<{ readonly session_id: string }, string>): string =>
  read.ok ? read.value.session_id : "";
