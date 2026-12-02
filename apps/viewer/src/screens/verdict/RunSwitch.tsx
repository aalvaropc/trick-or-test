import type { RunOrigin } from "../../app/run-state.js";

const LINKS: { origin: RunOrigin; label: string; href: string }[] = [
  { origin: "before", label: "before the hunt", href: "#/demo/before" },
  { origin: "after", label: "after the hunt", href: "#/demo/after" },
];

/** The switch between the two demo runs (21.3). Nothing is drawn without a Run_Origin. */
export function RunSwitch({ origin }: { origin: RunOrigin | undefined }) {
  if (origin === undefined) return null;
  return (
    <div className="verdict__switch">
      {LINKS.map((link) => (
        <a
          key={link.origin}
          href={link.href}
          className="verdict__switch-link"
          aria-current={link.origin === origin ? "true" : undefined}
        >
          {link.label}
        </a>
      ))}
    </div>
  );
}
