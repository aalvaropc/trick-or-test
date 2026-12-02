import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { render } from "@testing-library/react";
import { useEffect } from "react";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import { joinRun } from "../../src/loader/join-run.js";
import { parseFile } from "../../src/loader/parse.js";
import { buildRunModel, type RunModel } from "../../src/loader/run-model.js";
import type { ParsedFile } from "../../src/loader/types.js";
import { Verdict } from "../../src/screens/Verdict.js";
import { readFixture } from "../fixtures/load.js";

type Kind = "mutation-report" | "verdict" | "history";

const here = dirname(fileURLToPath(import.meta.url));
const demoRoot = join(here, "..", "..", "public", "demo");

const parsed = (kind: Kind, name: string, text: string): ParsedFile => {
  const result = parseFile(kind, text, name);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

const join3 = (files: ParsedFile[]): RunModel => {
  const joined = joinRun(files);
  if (!joined.ok) throw new Error(joined.error.message);
  return buildRunModel(joined.value);
};

/** The committed fixture, with or without its Verdict_File. */
export const fixtureRun = (withVerdict = true): RunModel =>
  join3([
    parsed("mutation-report", "report.json", readFixture("report.json")),
    ...(withVerdict ? [parsed("verdict", "verdict.json", readFixture("verdict.json"))] : []),
    parsed("history", "history.jsonl", readFixture("history.jsonl")),
  ]);

/** One of the two demo runs read from `public/demo`. */
export const demoRun = (name: "before" | "after"): RunModel => {
  const read = (file: string): string => readFileSync(join(demoRoot, name, file), "utf8");
  return join3([
    parsed("mutation-report", "mutation-report.json", read("mutation-report.json")),
    parsed("verdict", "verdict.json", read("verdict.json")),
    parsed("history", "history.jsonl", read("history.jsonl")),
  ]);
};

function Loader({ model }: { model: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value: model });
  }, [applyLoad, model]);
  return null;
}

/** Renders the Verdict screen with the run open. */
export const renderVerdict = (model: RunModel) =>
  render(
    <RunProvider>
      <Loader model={model} />
      <Verdict />
    </RunProvider>,
  );

/**
 * The text blocks of a subtree: text grouped by the nearest `p`, `li`, `dd`, `dt`, `td`, `th`,
 * heading, `summary`, `button`, `a` or `label`, as `cross-cutting.test.tsx` groups it.
 */
export const BLOCK_SELECTOR =
  "p, li, dd, dt, td, th, h1, h2, h3, h4, h5, h6, summary, button, a, label";

export function textBlocks(root: HTMLElement, skip = ""): { block: Element; text: string }[] {
  const copy = root.cloneNode(true) as HTMLElement;
  const removed =
    skip === "" ? "pre, code, svg, script, style" : `pre, code, svg, script, style, ${skip}`;
  for (const node of copy.querySelectorAll(removed)) node.remove();
  const blocks = new Map<Element, string[]>();
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent === null) continue;
    const block = parent.closest(BLOCK_SELECTOR) ?? parent;
    blocks.set(block, [...(blocks.get(block) ?? []), node.textContent ?? ""]);
  }
  return [...blocks.entries()]
    .map(([block, parts]) => ({ block, text: parts.join(" ").replace(/\s+/g, " ").trim() }))
    .filter((entry) => entry.text !== "");
}
