import { type ReactNode, useEffect, useMemo } from "react";
import { barLinks } from "./bar-links.js";
import { LogoMark } from "./LogoMark.js";
import { useRun } from "./run-context.js";
import { hiddenTitle, tabIconHref, unguardedCount, watchTab } from "./tab-verdict.js";

export type ScreenId = "landing" | "verdict" | "specimen" | "hunt" | "plain" | "bestiary";

/** The Tab names, the words the visitor sees. They feed the document title only, never the `<h1>` (13.6). */
export const SCREEN_NAMES: Record<ScreenId, string> = {
  landing: "Landing",
  verdict: "Verdict",
  specimen: "Autopsy",
  hunt: "History",
  plain: "Plain view",
  bestiary: "Bestiary",
};

const APP_NAME = "Trick or Test";

/** The document title of a screen (10.11). Also set at route change, before a transition (50.10). */
export const screenTitle = (screen: ScreenId): string => `${SCREEN_NAMES[screen]} - ${APP_NAME}`;

/**
 * Page_Frame of every screen (13.4, 13.5): the product mark (the logo and the name, 13.12), the
 * single `<h1>` with the
 * Screen_Title, the navigation links and a bottom rule. The document title keeps the screen name
 * (10.11). The Plain_View also links to the Verdict_Screen when a Run is open.
 */
export function ScreenFrame({
  screen,
  title,
  eyebrow,
  intro,
  children,
}: {
  screen: ScreenId;
  title: ReactNode;
  eyebrow?: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
}) {
  const { run } = useRun();
  const documentTitle = screenTitle(screen);

  useEffect(() => {
    document.title = documentTitle;
  }, [documentTitle]);

  // The tab carries the verdict of the shown Run (haunted-tab). The Landing never shows the open Run.
  const unguarded = useMemo(
    () => unguardedCount(screen === "landing" ? undefined : run),
    [screen, run],
  );
  const iconHref = tabIconHref(unguarded);
  const hidden = hiddenTitle(unguarded, APP_NAME);
  useEffect(
    () => watchTab(document, { iconHref, visibleTitle: documentTitle, hiddenTitle: hidden }),
    [iconHref, documentTitle, hidden],
  );

  const links = barLinks(screen, run !== undefined);

  return (
    <div className="page" data-screen={screen}>
      <header
        className="page__header"
        data-links={String(links.length)}
        data-eyebrow={eyebrow === undefined || eyebrow === null ? undefined : "true"}
      >
        <p className="page__mark">
          {screen === "landing" ? (
            <>
              <LogoMark />
              {APP_NAME}
            </>
          ) : (
            <a href="#/">
              <LogoMark />
              {APP_NAME}
            </a>
          )}
        </p>
        {eyebrow}
        <h1 className="page__title">{title}</h1>
        <nav className="page__nav" aria-label="Screens">
          {links.map((link) => (
            <a key={link.href} href={link.href} aria-current={link.current ? "page" : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        {intro}
      </header>
      <main className="page__main">{children}</main>
    </div>
  );
}
