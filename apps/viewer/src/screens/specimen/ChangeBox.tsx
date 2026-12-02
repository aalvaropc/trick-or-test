import type { ChangeBox as ChangeBoxView, ChangeLine } from "./change-box.js";

function LineText({ line }: { line: ChangeLine }) {
  return (
    <code className="specimen__change-text">
      {line.parts === undefined
        ? line.text
        : line.parts.map((part, i) =>
            part.kind === "removed" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a line are fixed and ordered
              <del key={i}>{part.text}</del>
            ) : (
              // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a line are fixed and ordered
              <span key={i}>{part.text}</span>
            ),
          )}
    </code>
  );
}

function Rows({ lines }: { lines: readonly ChangeLine[] }) {
  return (
    <table className="specimen__change-rows">
      <tbody>
        {lines.map((line) => (
          <tr
            className="specimen__change-row"
            data-sign={line.sign}
            key={`${line.sign}${line.lineNumber}`}
          >
            <td className="specimen__change-number">{line.lineNumber}</td>
            <td className="specimen__change-sign">{line.sign}</td>
            <td className="specimen__change-line">
              <LineText line={line} />
              {line.suffix === undefined ? null : (
                <>
                  {" "}
                  <span className="specimen__change-state">{line.suffix}</span>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The Change box of 24.3 to 24.8: the label, then the rows or the notices. */
export function ChangeBox({ box }: { box: ChangeBoxView }) {
  return (
    <div className="specimen__change-box">
      <p className="specimen__where">
        <code>{box.file}</code>
        {" · line "}
        <span>{box.startLine}</span>
      </p>
      {box.kind === "no-source" ? (
        <>
          <p className="specimen__change-note">original line unavailable</p>
          {box.replacement === undefined ? null : (
            <p className="specimen__change-note">
              {"replacement: "}
              <code>{box.replacement}</code>
            </p>
          )}
        </>
      ) : (
        <>
          <Rows lines={box.lines} />
          {box.kind === "no-replacement" ? (
            <p className="specimen__change-note">mutated line unavailable</p>
          ) : null}
        </>
      )}
    </div>
  );
}
