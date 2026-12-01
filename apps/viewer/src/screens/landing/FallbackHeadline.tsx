/** The Screen_Title shown when the Replay is not drawn (criterion 2.10). */
export const FALLBACK_TITLE = "We planted a bug. All the tests still pass.";

/**
 * The line under the fallback headline: the two demo links, drawn once here because no Replay
 * footer holds them (criteria 2.10 and 3.12). Both links are always active.
 */
export function FallbackHeadline() {
  return (
    <p className="landing__fallback">
      Open the full report: <a href="#/demo/before">before the hunt</a>{" "}
      <a href="#/demo/after">after the hunt</a>
    </p>
  );
}
