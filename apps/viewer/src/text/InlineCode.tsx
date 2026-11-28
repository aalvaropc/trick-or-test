import { splitInlineCode } from "./inline-code.js";

/** Shows a Criterion_Text: each Backtick_Run as a `code` element, the rest as text. */
export function CriterionText({ text }: { text: string }) {
  const parts = splitInlineCode(text);
  return (
    <>
      {parts.map((part, index) =>
        part.kind === "code" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts are static for a given text
          <code key={index}>{part.value}</code>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts are static for a given text
          <span key={index}>{part.value}</span>
        ),
      )}
    </>
  );
}
