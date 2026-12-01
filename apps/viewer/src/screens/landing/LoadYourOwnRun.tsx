import { CriterionText } from "../../text/InlineCode.js";
import { DropZone } from "./DropZone.js";

/** "Load your own run." (Requirement 6, criterion 6.9). The drop zone keeps its behaviour. */
export function LoadYourOwnRun() {
  return (
    <section className="load-run" aria-labelledby="load-run-title">
      <h2 className="load-run__title" id="load-run-title">
        Load your own run.
      </h2>
      <p className="load-run__sentence">
        Run Trick or Test on your project, then drop its files here.
      </p>
      <DropZone />
      <p className="load-run__privacy">Your files never leave the browser.</p>
      <p className="load-run__files">
        <CriterionText text="`mutation-report.json` is required. `verdict.json` and `history.jsonl` are optional." />
      </p>
    </section>
  );
}
