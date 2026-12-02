import { cleanup, render } from "@testing-library/react";
import type { BaselineTest, ClaimCounts } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { ClaimsBlock } from "../../../src/screens/verdict/ClaimsBlock.js";
import { parseRules, readStyleSheets } from "../../styles/css-source.js";
import { baselineTest, runModel } from "./model-fixtures.js";

afterEach(cleanup);

const counts: ClaimCounts = {
  held: 1,
  notHeld: 1,
  notHeldOthersKilledAll: 1,
  notHeldOthersDidNot: 0,
  total: 3,
  unchecked: 1,
  unknownCriterion: 0,
} as unknown as ClaimCounts;

const claim = (criterion: string, outcome: string, otherTestsKilledAll?: boolean) =>
  ({
    criterion,
    outcome,
    ...(otherTestsKilledAll === undefined ? {} : { otherTestsKilledAll }),
  }) as unknown as NonNullable<BaselineTest["claims"]>[number];

const tests = [
  baselineTest("test/cart.test.ts::applies the coupon", "example", [
    claim("2.1", "not-held", true),
    claim("2.2", "held"),
  ]),
  baselineTest("lonely test", "example", [claim("3.1", "unchecked")]),
  baselineTest("test/none.test.ts::has no claim", "example"),
];

const model = () => runModel({ claimCounts: counts, baselineTests: tests });

const OUTCOMES = ["held", "not-held-others", "not-held-none", "unchecked", "unknown"] as const;

describe("16 the claims block", () => {
  it("16.15 the block is not drawn without claimCounts or without a claim", () => {
    const none = render(<ClaimsBlock model={runModel({ baselineTests: tests })} />);
    expect(none.container.querySelector(".claims")).toBeNull();
    cleanup();
    const noClaim = render(
      <ClaimsBlock
        model={runModel({ claimCounts: counts, baselineTests: [baselineTest("a::b")] })}
      />,
    );
    expect(noClaim.container.querySelector(".claims")).toBeNull();
  });

  it("16.15 the heading is one text", () => {
    const { container } = render(<ClaimsBlock model={model()} />);
    const heading = container.querySelector("h2");
    expect(heading?.textContent).toBe("2 claims checked. 1 held.");
    expect(heading?.children).toHaveLength(0);
  });

  it("16.16 the line and the one sentence, each in its own p", () => {
    const { container } = render(<ClaimsBlock model={model()} />);
    const paragraphs = [...container.querySelectorAll(".claims > p")];
    expect(paragraphs.map((p) => p.textContent)).toEqual([
      "A claim is a note above a test that names the promises it validates.",
      "1 did not hold, and another test caught the bug.",
    ]);
  });

  it("16.17 a row holds p.claim__file, p.claim__name and ul.claim__marks as separate elements", () => {
    const { container } = render(<ClaimsBlock model={model()} />);
    const rows = [...container.querySelectorAll("ul.claims__rows > li.claim")];
    expect(rows).toHaveLength(2);
    expect([...(rows[0]?.children ?? [])].map((el) => `${el.tagName}.${el.className}`)).toEqual([
      "P.claim__file",
      "P.claim__name",
      "UL.claim__marks",
    ]);
    expect(rows[0]?.querySelector(".claim__file")?.textContent).toBe("test/cart.test.ts");
    expect(rows[0]?.querySelector(".claim__name")?.textContent).toBe("applies the coupon");
    expect(rows[1]?.querySelector(".claim__file")).toBeNull();
    expect(rows[1]?.querySelector(".claim__name")?.textContent).toBe("lonely test");
  });

  it("16.17 each mark is li.claim__item with data-outcome, span.claim__mark, span.claim__id and the outcome text for assistive technology, and its textContent reads 2.1 did not hold, another test caught the bug", () => {
    const { container } = render(<ClaimsBlock model={model()} />);
    const items = [...container.querySelectorAll(".claim__marks > li.claim__item")];
    expect(items.map((li) => li.getAttribute("data-outcome"))).toEqual([
      "not-held-others",
      "held",
      "unchecked",
    ]);
    const first = items[0];
    expect(first?.textContent).toBe("2.1 did not hold, another test caught the bug");
    expect(first?.querySelector("span.claim__mark")?.getAttribute("aria-hidden")).toBe("true");
    expect(first?.querySelector("span.claim__id")?.textContent).toBe("2.1");
    expect(first?.querySelector("span.claim__outcome")?.textContent).toBe(
      "did not hold, another test caught the bug",
    );
  });

  it("16.18 the five outcomes differ by data-outcome and no mark is an svg, an img or a text glyph", () => {
    const every = OUTCOMES.map((outcome) => {
      const found = {
        held: claim("1.1", "held"),
        "not-held-others": claim("1.2", "not-held", true),
        "not-held-none": claim("1.3", "not-held", false),
        unchecked: claim("1.4", "unchecked"),
        unknown: claim("1.5", "unknown-criterion"),
      }[outcome];
      return found;
    });
    const { container } = render(
      <ClaimsBlock
        model={runModel({
          claimCounts: counts,
          baselineTests: [baselineTest("f.ts::n", "example", every)],
        })}
      />,
    );
    const items = [...container.querySelectorAll(".claim__marks > li")];
    expect(items.map((li) => li.getAttribute("data-outcome"))).toEqual([...OUTCOMES]);
    for (const mark of container.querySelectorAll(".claim__mark")) {
      expect(mark.textContent).toBe("");
      expect(mark.children).toHaveLength(0);
    }
    expect(container.querySelector("svg, img")).toBeNull();
  });

  it("18.22 the style sheet gives each data-outcome its mark colour and id colour from the table of the design, using tokens only (held: verdigris mark, bone-dim id; not held: ember mark and id; not checked and not in the spec: mist mark and id)", () => {
    const rules = Object.values(readStyleSheets()).flatMap((css) => parseRules(css));
    const colour = (outcome: string, part: string): string | undefined =>
      rules.find((r) => r.selector.endsWith(`[data-outcome="${outcome}"] .claim__${part}`))
        ?.declarations.color;
    const table: Record<string, [string, string]> = {
      held: ["var(--verdigris)", "var(--bone-dim)"],
      "not-held-others": ["var(--ember)", "var(--ember)"],
      "not-held-none": ["var(--ember)", "var(--ember)"],
      unchecked: ["var(--mist)", "var(--mist)"],
      unknown: ["var(--mist)", "var(--mist)"],
    };
    for (const [outcome, [mark, id]] of Object.entries(table)) {
      expect(colour(outcome, "mark")).toBe(mark);
      expect(colour(outcome, "id")).toBe(id);
    }
    const bold = rules.find((r) =>
      r.selector.endsWith('[data-outcome="not-held-none"] .claim__id'),
    );
    expect(bold?.declarations["font-weight"]).toBe("700");
    const claimRules = rules.filter((r) => /claim/.test(r.selector));
    for (const rule of claimRules) {
      expect(JSON.stringify(rule.declarations)).not.toMatch(/#[0-9a-fA-F]{3,8}|rgb|hsl/);
    }
  });

  it("16.19 the legend lists each outcome present with its mark and text", () => {
    const { container } = render(<ClaimsBlock model={model()} />);
    const items = [...container.querySelectorAll("ul.claims__legend > li")];
    expect(items.map((li) => li.getAttribute("data-outcome"))).toEqual([
      "held",
      "not-held-others",
      "unchecked",
    ]);
    expect(items.map((li) => li.querySelector("p")?.textContent)).toEqual([
      "held",
      "did not hold, another test caught the bug",
      "not checked: no bug was planted",
    ]);
    for (const li of items) expect(li.querySelectorAll("span.claim__mark")).toHaveLength(1);
  });
});
