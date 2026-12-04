import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider } from "../../src/app/run-context.js";
import { ScreenFrame, type ScreenId } from "../../src/app/ScreenFrame.js";
import { parseRules, readStyleSheets } from "../styles/css-source.js";

const LINKED: ScreenId[] = ["verdict", "specimen", "hunt", "plain", "bestiary"];
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

/** The path data of the small cut of the mark, as `docs/brand/mark-small-dark.svg` holds it. */
const brandPaths = (): string[] =>
  [
    ...readFileSync(resolve(repoRoot, "docs/brand/mark-small-dark.svg"), "utf8").matchAll(
      /\bd="([^"]*)"/g,
    ),
  ].map((m) => m[1] ?? "");

const frame = (id: ScreenId) =>
  render(
    <RunProvider>
      <ScreenFrame screen={id} title="A title">
        <p>body</p>
      </ScreenFrame>
    </RunProvider>,
  );

const logoOf = (container: HTMLElement, id: ScreenId): SVGSVGElement | null => {
  const host = id === "landing" ? "p.page__mark" : "p.page__mark a";
  return container.querySelector(`${host} > svg.page__logo`);
};

afterEach(cleanup);

describe("the logo in the bar (13.12)", () => {
  it.each(LINKED)("13.12 the home link of %s starts with the small cut of the mark", (id) => {
    const { container } = frame(id);
    const link = container.querySelector("p.page__mark a");
    const logo = logoOf(container, id);
    expect(logo).not.toBeNull();
    expect(link?.firstElementChild).toBe(logo);
  });

  it("13.12 the Landing shows the small cut before the name, with no link", () => {
    const { container } = frame("landing");
    const mark = container.querySelector("p.page__mark");
    const logo = logoOf(container, "landing");
    expect(mark?.querySelector("a")).toBeNull();
    expect(logo).not.toBeNull();
    expect(mark?.firstElementChild).toBe(logo);
  });

  it.each([...LINKED, "landing" as const])(
    "13.12 the logo of %s is hidden from assistive technology and adds no text",
    (id) => {
      const { container } = frame(id);
      const logo = logoOf(container, id);
      expect(logo?.getAttribute("aria-hidden")).toBe("true");
      expect(logo?.getAttribute("focusable")).toBe("false");
      expect(logo?.querySelector("title")).toBeNull();
      expect(logo?.textContent).toBe("");
      expect(container.querySelector("p.page__mark")?.textContent).toBe("Trick or Test");
    },
  );

  it("13.12 the home link keeps the accessible name Trick or Test", () => {
    frame("verdict");
    expect(screen.getByRole("link", { name: "Trick or Test" }).getAttribute("href")).toBe("#/");
  });

  it("13.12 the logo draws the paths of docs/brand/mark-small-dark.svg in its viewBox", () => {
    const { container } = frame("hunt");
    const logo = logoOf(container, "hunt");
    expect(logo?.getAttribute("viewBox")).toBe("16 16 224 224");
    const paths = [...(logo?.querySelectorAll("path") ?? [])].map((p) => p.getAttribute("d"));
    expect(brandPaths()).toHaveLength(2);
    expect(paths).toEqual(brandPaths());
  });

  it("13.12 the logo is between 16 and 32 px, square", () => {
    const { container } = frame("plain");
    const logo = logoOf(container, "plain");
    const width = Number(logo?.getAttribute("width"));
    const height = Number(logo?.getAttribute("height"));
    expect(width).toBeGreaterThanOrEqual(16);
    expect(width).toBeLessThanOrEqual(32);
    expect(height).toBe(width);
  });
});

describe("the style sheet of the logo (13.12)", () => {
  const rules = Object.values(readStyleSheets()).flatMap((css) => parseRules(css));
  const fillOf = (cls: string) =>
    rules.find((r) => r.selector === `.page__logo .${cls}`)?.declarations.fill;

  it("13.12 the line is mist and the dome is bone, from the tokens", () => {
    expect(fillOf("page__logo-line")).toBe("var(--mist)");
    expect(fillOf("page__logo-dome")).toBe("var(--bone)");
  });

  it("13.12 the dome keeps its eyes as holes (evenodd)", () => {
    expect(
      rules.find((r) => r.selector === ".page__logo .page__logo-dome")?.declarations["fill-rule"],
    ).toBe("evenodd");
  });
});
