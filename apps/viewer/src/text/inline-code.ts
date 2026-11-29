/** A piece of a Criterion_Text: plain text, or the inside of a Backtick_Run. */
export type TextPart =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "code"; readonly value: string };

/**
 * Splits a text into plain text and Inline_Code. A Backtick_Run is a backtick,
 * one or more non-backtick characters, then the next backtick, read from left
 * to right without overlap. Every other backtick stays in a text part.
 */
export function splitInlineCode(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(/`([^`]+)`/g)) {
    const start = match.index;
    if (start > last) {
      parts.push({ kind: "text", value: text.slice(last, start) });
    }
    parts.push({ kind: "code", value: match[1] ?? "" });
    last = start + match[0].length;
  }
  if (last < text.length) {
    parts.push({ kind: "text", value: text.slice(last) });
  }
  return parts;
}

/** Inverse of `splitInlineCode`: code parts get their backticks back. */
export function joinInlineCode(parts: readonly TextPart[]): string {
  return parts.map((p) => (p.kind === "code" ? `\`${p.value}\`` : p.value)).join("");
}
