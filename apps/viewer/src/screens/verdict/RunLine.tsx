import type { RunLineParts } from "./run-line.js";

const SEPARATOR = " · ";

/** The run line (14.6): the spec name in its own span, then the other parts. Nothing when empty. */
export function RunLine({ parts }: { parts: RunLineParts | undefined }) {
  if (parts === undefined) return null;
  const { specName, rest } = parts;
  const tail = rest.join(SEPARATOR);
  return (
    <p className="verdict__run-line">
      {specName === undefined ? null : <span className="verdict__spec-name">{specName}</span>}
      {specName !== undefined && tail !== "" ? SEPARATOR : null}
      {tail}
    </p>
  );
}
