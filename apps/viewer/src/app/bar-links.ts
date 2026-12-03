export type BarScreen = "landing" | "verdict" | "specimen" | "hunt" | "plain" | "bestiary";

export type BarLink = {
  readonly label: string;
  readonly href: string;
  /** True when the link is the shown screen (`aria-current="page"`). */
  readonly current: boolean;
};

const VERDICT = { label: "Verdict", href: "#/verdict", screen: "verdict" } as const;
const HISTORY = { label: "History", href: "#/hunt", screen: "hunt" } as const;
const PLAIN = { label: "Plain view", href: "#/plain", screen: "plain" } as const;
const BESTIARY = { label: "Bestiary", href: "#/bestiary", screen: "bestiary" } as const;

/**
 * The links of the bar, from the shown screen and from "a Run is open" alone (57.1 to 57.3).
 * With a Run: Verdict, History, Plain view, Bestiary. Without: Plain view, Bestiary. The link of
 * the shown Verdict, Hunt, Plain view or Bestiary is current; the Landing and the Specimen mark none.
 */
export function barLinks(screen: BarScreen, hasRun: boolean): readonly BarLink[] {
  const entries = hasRun ? [VERDICT, HISTORY, PLAIN, BESTIARY] : [PLAIN, BESTIARY];
  return entries.map(({ label, href, screen: target }) => ({
    label,
    href,
    current: target === screen,
  }));
}
