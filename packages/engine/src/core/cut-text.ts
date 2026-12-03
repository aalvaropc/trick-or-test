// Cutting a text for a reader with a limited context (mcp-server spec). Pure: no `node:` import.

/** The text whole when it has at most `max` characters, otherwise its first `max - 1` and `…`. */
export const cutText = (text: string, max: number): string =>
  text.length <= max ? text : `${text.slice(0, Math.max(0, max - 1))}…`;

/** The first line of `text` that is not empty after trimming, trimmed, or `""`. */
export const firstNonEmptyLine = (text: string): string =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line !== "") ?? "";
