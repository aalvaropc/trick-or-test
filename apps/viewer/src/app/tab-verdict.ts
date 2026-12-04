import plainIcon from "../assets/favicon.svg";
import bonesIcon from "../assets/favicon-bones.svg";
import survivorIcon from "../assets/favicon-survivor.svg";
import type { RunModel } from "../loader/run-model.js";
import { promiseTally } from "../screens/verdict/figures.js";

/**
 * The tab carries the verdict of the Run on screen (haunted-tab). Pure functions, and `watchTab`,
 * the one function that touches the document, which it takes as an argument. No React here,
 * because only .tsx files may import react (12.8).
 */

/** The URLs of the three tab icons. Imported, so the build emits each as a hashed file (1.7). */
export const TAB_ICONS = { plain: plainIcon, survivor: survivorIcon, bones: bonesIcon } as const;

/** The "unguarded" value of the Promises figure of the shown Run (1.5), absent with no Seal. */
export function unguardedCount(run: RunModel | undefined): number | undefined {
  return run === undefined ? undefined : promiseTally(run)?.unguarded;
}

/** The survivor for 1 or more (1.1), the bones for 0 (1.2), today's favicon when absent (1.3). */
export function tabIconHref(unguarded: number | undefined): string {
  if (unguarded === undefined) return TAB_ICONS.plain;
  return unguarded === 0 ? TAB_ICONS.bones : TAB_ICONS.survivor;
}

/** The title of a hidden tab (2.1, 2.2), undefined when no promise is unguarded (2.4). */
export function hiddenTitle(unguarded: number | undefined, appName: string): string | undefined {
  if (unguarded === undefined || unguarded === 0) return undefined;
  const noun = unguarded === 1 ? "promise" : "promises";
  return `${unguarded} ${noun} unguarded · ${appName}`;
}

export type TabState = {
  iconHref: string;
  /** The Document title of the shown screen. */
  visibleTitle: string;
  hiddenTitle: string | undefined;
};

/**
 * Sets the `href` of the one icon link, if there is one (1.4), and follows `visibilitychange`:
 * hidden with a hidden title sets it, visible again puts back the screen's title (2.1 to 2.5).
 * Returns the cleanup, which removes the listener and puts back the screen's title (2.6).
 */
export function watchTab(doc: Document, tab: TabState): () => void {
  const link = doc.querySelector('link[rel="icon"]');
  if (link !== null && link.getAttribute("href") !== tab.iconHref) {
    link.setAttribute("href", tab.iconHref);
  }
  let hiddenShown = false;
  const apply = (): void => {
    if (doc.visibilityState === "hidden") {
      if (tab.hiddenTitle === undefined) return;
      doc.title = tab.hiddenTitle;
      hiddenShown = true;
    } else if (hiddenShown) {
      doc.title = tab.visibleTitle;
      hiddenShown = false;
    }
  };
  apply();
  doc.addEventListener("visibilitychange", apply);
  return () => {
    doc.removeEventListener("visibilitychange", apply);
    if (hiddenShown) doc.title = tab.visibleTitle;
  };
}
