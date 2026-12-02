import type { BreadcrumbItem } from "./autopsy-breadcrumb.js";

/** The breadcrumb of the Autopsy (22.3, 22.4). The id of the Bug is the whole text of one span. */
export function Breadcrumb({ items }: { items: readonly BreadcrumbItem[] }) {
  return (
    <nav className="specimen__breadcrumb" aria-label="Breadcrumb">
      <ol>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          const key = item.kind === "id" ? `id:${item.id}` : item.label;
          return (
            <li key={key} aria-current={last ? "page" : undefined}>
              {item.kind === "link" ? (
                <a href={item.href}>{item.label}</a>
              ) : item.kind === "id" ? (
                <span>{item.id}</span>
              ) : (
                item.label
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
