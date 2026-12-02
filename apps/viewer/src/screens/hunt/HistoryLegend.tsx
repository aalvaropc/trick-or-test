import { SEAL_KIND, SealDrawing } from "../verdict/SealGrid.js";
import type { HistoryLegend as HistoryLegendView } from "./legend.js";

/** The legend of 30.7: one paragraph, no list. The Seals are hidden from assistive technology. */
export function HistoryLegend({ legend }: { legend: HistoryLegendView }) {
  return (
    <p className="hunt__legend">
      {legend.entries.map((entry) => (
        <span key={entry.status} className="hunt__legend-entry">
          <SealDrawing kind={SEAL_KIND[entry.status].kind} /> {entry.word}
        </span>
      ))}{" "}
      <span className="hunt__legend-grouped">{legend.groupedText}</span>
    </p>
  );
}
