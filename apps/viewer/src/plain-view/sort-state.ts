import type { ColumnId } from "./columns.js";
import type { SortDirection } from "./sort.js";

/** The sort the Plain_Table opens with (33.8): Result, descending. */
export const INITIAL_SORT: { column: ColumnId; direction: SortDirection } = {
  column: "state",
  direction: "descending",
};
