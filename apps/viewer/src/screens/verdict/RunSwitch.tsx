import type { MouseEvent } from "react";
import type { RunOrigin } from "../../app/run-state.js";

const LINKS: { origin: RunOrigin; label: string; href: string }[] = [
  { origin: "before", label: "before the hunt", href: "#/demo/before" },
  { origin: "after", label: "after the hunt", href: "#/demo/after" },
];

/**
 * The switch between the two demo runs (21.3). Nothing is drawn without a Run_Origin.
 * `onActivate` is told of each activation of a link, with the Run_Origin it opens
 * (erase-on-switch 1.1); the markup does not depend on it.
 */
export function RunSwitch({
  origin,
  onActivate,
}: {
  origin: RunOrigin | undefined;
  onActivate?: ((event: MouseEvent<HTMLAnchorElement>, target: RunOrigin) => void) | undefined;
}) {
  if (origin === undefined) return null;
  return (
    <div className="verdict__switch">
      {LINKS.map((link) => (
        <a
          key={link.origin}
          href={link.href}
          className="verdict__switch-link"
          aria-current={link.origin === origin ? "true" : undefined}
          onClick={onActivate === undefined ? undefined : (event) => onActivate(event, link.origin)}
        >
          {link.label}
        </a>
      ))}
    </div>
  );
}
