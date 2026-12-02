/** The label "The input" and the call of the witness (Requirement 5, criterion 1). */
export function WitnessInput({ call }: { call: string }) {
  return (
    <div className="witness__input">
      <p className="witness__label">The input</p>
      <pre className="witness__code">
        <code>{call}</code>
      </pre>
    </div>
  );
}
