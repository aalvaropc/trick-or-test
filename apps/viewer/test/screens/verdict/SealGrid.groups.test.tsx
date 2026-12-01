import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { RunModel } from "../../../src/loader/run-model.js";
import { SealGrid } from "../../../src/screens/verdict/SealGrid.js";
import { parseRules, readStyleSheets } from "../../styles/css-source.js";
import { mutant, runModel } from "./model-fixtures.js";

afterEach(cleanup);

const coverage = [
  { criterion: "3.1", status: "guarded", text: "Tax is rounded" },
  { criterion: "1.1", status: "guarded" },
  { criterion: "3.2", status: "unguarded", text: "Total adds tax" },
  { criterion: "2.1", status: "skipped", reason: "No export shows it" },
  { criterion: "2.2", status: "unattacked" },
  { criterion: "4.1", status: "mystery" },
];
const requirements = [
  { requirement: 3, title: "Tax and Total" },
  { requirement: 1, title: "Lines" },
];
const mutants = [
  mutant("m6", { requirement: "3.2", line: 7 }),
  mutant("m7", { requirement: "3.2", line: 9 }),
];

const model = (): RunModel => runModel({ coverage, requirements, mutants });
const drawn = () => render(<SealGrid model={model()} />).container;

describe("16.8 the groups", () => {
  it("16.8 one details per group in first-appearance order, with its summary parts as separate elements", () => {
    const groups = [...drawn().querySelectorAll(".seal-grid > details.promise-group")];
    expect(groups.map((g) => g.querySelector(".promise-group__number")?.textContent)).toEqual([
      "3",
      "1",
      "2",
      "4",
    ]);
    const summary = groups[0]?.querySelector(":scope > summary");
    expect([...(summary?.children ?? [])].map((c) => c.className)).toEqual([
      "promise-group__number",
      "promise-group__title",
      "promise-group__seals",
      "promise-group__counts",
    ]);
    expect(summary?.querySelector(".promise-group__title")?.textContent).toBe("Tax and Total");
    expect(summary?.querySelectorAll(".promise-group__seals svg")).toHaveLength(2);
    expect(summary?.querySelector(".promise-group__counts")?.textContent).toBe(
      "1 guarded · 1 unguarded",
    );
    expect(summary?.querySelector(".promise-group__unguarded")?.textContent).toBe("1 unguarded");
    expect(groups[2]?.querySelector(".promise-group__title")).toBeNull();
  });

  it("16.8 the summary Seals are hidden from assistive technology and hold no text", () => {
    const seals = drawn().querySelector(".promise-group__seals");
    expect(seals?.getAttribute("aria-hidden")).toBe("true");
    expect(seals?.textContent).toBe("");
    for (const svg of seals?.querySelectorAll("svg") ?? []) {
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("16.9 only a group with an unguarded promise is open", () => {
    const groups = [...drawn().querySelectorAll("details.promise-group")];
    expect(groups.map((g) => (g as HTMLDetailsElement).open)).toEqual([true, false, false, false]);
  });
});

describe("16.10 the rows", () => {
  it("16.10 a row has data-testid seal-<id>, data-seal, the Seal as its first svg, the id as h3, .seal__text only when the entry has text, and the status word as p.seal__label with its data-status", () => {
    const root = drawn();
    const row = root.querySelector('[data-testid="seal-3.1"]');
    expect(row?.getAttribute("data-seal")).toBe("closed");
    expect(row?.querySelector("svg")?.getAttribute("class")).toBe("seal__drawing");
    expect(row?.querySelector("h3")?.textContent).toBe("3.1");
    expect(row?.querySelector(".seal__text")?.textContent).toBe("Tax is rounded");
    const label = row?.querySelector("p.seal__label");
    expect(label?.textContent).toBe("guarded");
    expect(label?.getAttribute("data-status")).toBe("guarded");
    expect(root.querySelector('[data-testid="seal-1.1"] .seal__text')).toBeNull();
  });

  it("16.11 the status words are the new ones and none of skipped or no mutant bred is drawn", () => {
    const root = drawn();
    const words = [...root.querySelectorAll("p.seal__label")].map((p) => p.textContent);
    expect(words).toEqual([
      "guarded",
      "unguarded",
      "guarded",
      "set aside",
      "no bug planted",
      "unrecognised status",
    ]);
    const text = (root.textContent ?? "").toLowerCase();
    expect(text).not.toContain("skipped");
    expect(text).not.toContain("no mutant bred");
  });

  it("16.12 an unguarded row holds the creature links in .seal__survivors", () => {
    const row = drawn().querySelector('[data-testid="seal-3.2"]');
    const links = [...(row?.querySelectorAll(".seal__survivors a") ?? [])];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#/mutant/m6", "#/mutant/m7"]);
    expect(row?.querySelectorAll("a")).toHaveLength(2);
  });

  it("16.12 a set-aside row shows p.seal__set-aside then .seal__reason with the reason only", () => {
    const body = drawn().querySelector('[data-testid="seal-2.1"] .seal__body');
    expect([...(body?.children ?? [])].map((c) => c.className)).toEqual([
      "seal__set-aside",
      "seal__reason",
    ]);
    expect(body?.querySelector(".seal__set-aside")?.textContent).toBe("Set aside.");
    expect(body?.querySelector(".seal__reason")?.textContent).toBe("No export shows it");
  });

  it("16.12 an unrecognised status shows the raw status in .seal__reason", () => {
    const row = drawn().querySelector('[data-testid="seal-4.1"]');
    expect(row?.getAttribute("data-seal")).toBe("unrecognised");
    expect(row?.querySelector(".seal__reason")?.textContent).toBe("mystery");
  });

  it("19.13 .seal__text and .seal__reason hold nothing else", () => {
    const root = drawn();
    for (const el of root.querySelectorAll(".seal__text, .seal__reason")) {
      expect(el.querySelector("svg, a, p, ul, h3")).toBeNull();
    }
    expect(root.querySelector('[data-testid="seal-3.2"] .seal__text')?.textContent).toBe(
      "Total adds tax",
    );
  });
});

describe("16.13 the whole list", () => {
  it("16.13 the rows number exactly the entries of the coverage list", () => {
    expect(drawn().querySelectorAll("li.seal")).toHaveLength(coverage.length);
  });

  it("16.14 a model with no requirements, metadata, history or mutants draws without throwing", () => {
    const bare = {
      report: {},
      verdict: { coverage: [{ criterion: "1.1", status: "guarded" }] },
      history: [],
      ignoredVerdictEntryCount: 0,
      mutants: [],
    } as unknown as RunModel;
    const { container } = render(<SealGrid model={bare} />);
    expect(container.querySelectorAll("li.seal")).toHaveLength(1);
    const none = render(<SealGrid model={{ ...bare, verdict: undefined }} />);
    expect(none.container.querySelectorAll("li.seal")).toHaveLength(0);
  });
});

describe("18.19 the sign of a summary", () => {
  const rules = Object.values(readStyleSheets()).flatMap((css) => parseRules(css));
  const closed = rules.filter((r) => r.selector.endsWith("summary::before"));
  const open = rules.filter((r) => r.selector.endsWith("[open] > summary::before"));

  it("18.19 the style sheet draws the sign of a summary as a before pseudo-element with two 2px borders and a rotate, hides the browser marker, and declares no svg, image, non-empty content, transition or animation for it", () => {
    const base = closed.find((r) => r.declarations["border-right"] !== undefined);
    expect(base?.declarations["border-right"]).toBe("2px solid var(--mist)");
    expect(base?.declarations["border-bottom"]).toBe("2px solid var(--mist)");
    expect(base?.declarations.width).toBe("8px");
    expect(base?.declarations.height).toBe("8px");
    expect(base?.declarations.transform).toBe("rotate(-45deg)");
    expect(open.some((r) => r.declarations.transform === "rotate(45deg)")).toBe(true);
    for (const rule of [...closed, ...open]) {
      const d = rule.declarations;
      expect(["", '""', undefined]).toContain(d.content);
      expect(d.transition).toBeUndefined();
      expect(d.animation).toBeUndefined();
      expect(d["background-image"]).toBeUndefined();
      expect(JSON.stringify(d)).not.toContain("url(");
    }
    const summary = rules.find(
      (r) => r.selector.endsWith("summary") && r.declarations["list-style"] === "none",
    );
    expect(summary).toBeDefined();
    const marker = rules.find((r) => r.selector.endsWith("summary::-webkit-details-marker"));
    expect(marker?.declarations.display).toBe("none");
  });
});
