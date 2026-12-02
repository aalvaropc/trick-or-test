import { SEAL_KIND, SealDrawing } from "../verdict/SealGrid.js";
import type { SealGroup } from "./history-rows.js";

/** The Seals of one Record grouped by requirement. Hidden from assistive technology (31.3). */
export function SealStrip({ groups }: { groups: readonly SealGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <div className="hunt__seals" aria-hidden="true">
      {groups.map((group) => (
        <div key={group.requirement} className="hunt__seal-group">
          <span>
            {group.statuses.map((status, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a static list that is never reordered
              <SealDrawing key={index} kind={SEAL_KIND[status].kind} />
            ))}
          </span>
          <p className="hunt__seal-number">{group.requirement}</p>
        </div>
      ))}
    </div>
  );
}
