import { cleanup, render, screen, within } from "@testing-library/react";
import type { BaselineTest, VerdictWitness } from "trick-or-test/report";
import { afterEach, describe, expect, it } from "vitest";
import { committedStory, type StoryEntry } from "../../../src/loader/story.js";
import { WitnessBlock } from "../../../src/screens/landing/WitnessBlock.js";
import type { Star } from "../../../src/screens/landing-select-star.js";

const ENTRY: StoryEntry = Object.values(committedStory)[0] as StoryEntry;

const WITNESS = {
  from: "src/cart.ts",
  export: "priceCart",
  args: [{ coupon: { kind: "fixed", amountCents: -100 } }],
  expected: { discountCents: 0, totalCents: 1000 },
  mutatedOutcome: { kind: "value", value: { discountCents: -100, totalCents: 1100 } },
} as unknown as VerdictWitness;

const star = (witness: VerdictWitness | undefined): Star => ({
  id: "oath-7.4-x",
  criterionId: "7.4",
  requirement: { requirement: 7, title: "Validation" },
  witness,
  file: "src/cart.ts",
  line: 12,
  original: "a",
  replacement: "b",
  killingTests: [],
});

const test1 = (id: string, ids: string[]): BaselineTest =>
  ({
    id,
    kind: "example",
    claims: ids.map((criterion) => ({ criterion, outcome: "not-held" })),
  }) as unknown as BaselineTest;

const CLAIMING = [test1("a.test.ts::one", ["7.4", "7.1"]), test1("b.test.ts::two", ["2.1"])];

const render1 = (
  opts: {
    witness?: VerdictWitness | undefined;
    entry?: StoryEntry | undefined;
    tests?: BaselineTest[];
  } = {},
) =>
  render(
    <WitnessBlock
      star={star("witness" in opts ? opts.witness : WITNESS)}
      tests={opts.tests ?? CLAIMING}
      promises={24}
      entry={"entry" in opts ? opts.entry : ENTRY}
    />,
  );

afterEach(cleanup);

describe("WitnessBlock", () => {
  it("5.1 the block title, the opening line with its three proof holes filled, the call, the table columns and the confirmation note", () => {
    const { container } = render1();
    expect(screen.getByRole("heading", { name: "One input, two answers." })).toBeTruthy();
    expect(
      screen.getByText(
        "A fixed coupon of -100 cents. The spec says the total is 1000. With the bug it is 1100.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("The input")).toBeTruthy();
    expect(container.querySelector("pre code")?.textContent).toBe(
      'priceCart(\n  {\n    "coupon": {\n      "kind": "fixed",\n      "amountCents": -100\n    }\n  }\n)',
    );
    const heads = [...container.querySelectorAll("thead th")].map((th) => th.textContent);
    expect(heads).toEqual(["Field", "Spec says", "Bug gives", "Differs"]);
    expect(
      screen.getByText("The spec's answer was confirmed by running the original code."),
    ).toBeTruthy();
  });

  it("5.2 the table rows and the not-equal mark", () => {
    const { container } = render1();
    const rows = [...container.querySelectorAll("tbody tr")].map((tr) =>
      [...tr.children].map((c) => c.textContent),
    );
    expect(rows).toEqual([
      ["discountCents", "0", "-100", "≠"],
      ["totalCents", "1000", "1100", "≠"],
    ]);
  });

  it("5.2 an equal key gets no mark", () => {
    const w = {
      ...WITNESS,
      expected: { a: 1, b: 2 },
      mutatedOutcome: { kind: "value", value: { a: 1, b: 3 } },
    } as unknown as VerdictWitness;
    const { container } = render1({ witness: w });
    const marks = [...container.querySelectorAll("tbody tr")].map(
      (tr) => tr.lastElementChild?.textContent,
    );
    expect(marks).toEqual(["", "≠"]);
  });

  it("5.3 a non-object side gives two labelled lines", () => {
    const w = {
      ...WITNESS,
      expected: 5,
      mutatedOutcome: { kind: "error", className: "RangeError" },
    } as unknown as VerdictWitness;
    const { container } = render1({ witness: w });
    expect(container.querySelector("table")).toBeNull();
    const answers = container.querySelectorAll(".witness__answer");
    expect(answers[0]?.textContent).toBe("Spec says 5");
    expect(answers[1]?.textContent).toContain("Bug gives ");
    expect(answers[1]?.textContent).toContain("RangeError");
  });

  it("5.4 the claim sentence names the ids of the claiming test", () => {
    render1();
    expect(
      screen.getByText(
        "1 test is annotated “Validates: Requirements 7.4, 7.1”. It passed with the bug in place.",
      ),
    ).toBeTruthy();
  });

  it("5.5 no claim gives no sentence and no placeholder", () => {
    const { container } = render1({ tests: [test1("b.test.ts::two", ["2.1"])] });
    expect(container.textContent).not.toContain("is annotated");
    expect(screen.getByRole("heading", { name: "Why nobody noticed" })).toBeTruthy();
  });

  it("5.7 the paragraphs, the quoted line with the emphasis in bold ember, and the three links appear when the entry exists", () => {
    const { container } = render1();
    expect(screen.getByText(/Its coupons come from a generator that starts at zero:/)).toBeTruthy();
    expect(
      screen.getByText(
        "Another test does run a coupon of -100. It only checks that no validation error is thrown.",
      ),
    ).toBeTruthy();
    const code = container.querySelector(".witness__why pre code");
    expect(code?.textContent).toBe("amountCents: fc.integer({ min: 0, max: 10_000_000 }),");
    expect(code?.querySelector("strong.witness__emphasis")?.textContent).toBe("min: 0");
    const links = within(container.querySelector(".witness__links") as HTMLElement).getAllByRole(
      "link",
    );
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      [
        "test/helpers/arbitraries.ts, line 37",
        "https://github.com/aalvaropc/trick-or-test/blob/main/examples/pricing/test/helpers/arbitraries.ts#L37",
      ],
      [
        "test/validation.test.ts, line 194",
        "https://github.com/aalvaropc/trick-or-test/blob/main/examples/pricing/test/validation.test.ts#L194",
      ],
      [
        "the commit Kiro made",
        "https://github.com/aalvaropc/trick-or-test/commit/51dfc4dbdaa604a607a1530bcfb582e00bd6eccf",
      ],
    ]);
  });

  it("5.7 a rejected link or an unfilled hole omits that item alone", () => {
    const entry: StoryEntry = {
      ...ENTRY,
      noticed: {
        ...ENTRY.noticed,
        followUp: "Value {{spec.missing.deep}} here.",
        testLink: { ...ENTRY.noticed.testLink, path: "../escape.ts" },
      },
    };
    const { container } = render1({ entry });
    expect(container.textContent).not.toContain("Value");
    expect(container.textContent).not.toContain("{{");
    const links = within(container.querySelector(".witness__links") as HTMLElement).getAllByRole(
      "link",
    );
    expect(links.map((a) => a.textContent)).toEqual([
      "test/helpers/arbitraries.ts, line 37",
      "the commit Kiro made",
    ]);
    expect(screen.getByText(/Its coupons come from a generator/)).toBeTruthy();
  });

  it("5.8 no witness omits One input, two answers and keeps Why nobody noticed with the proof-hole sentences omitted", () => {
    const { container } = render1({ witness: undefined });
    expect(screen.queryByRole("heading", { name: "One input, two answers." })).toBeNull();
    expect(container.querySelector("table")).toBeNull();
    expect(screen.queryByText("The input")).toBeNull();
    expect(screen.getByRole("heading", { name: "Why nobody noticed" })).toBeTruthy();
    expect(container.textContent).toContain("is annotated");
    expect(container.textContent).toContain("Its coupons come from a generator");
    expect(container.textContent).not.toContain("Another test does run");
  });

  it("5.9 an empty expected object shows the headings and no rows", () => {
    const w = {
      ...WITNESS,
      expected: {},
      mutatedOutcome: { kind: "value", value: { a: 1 } },
    } as unknown as VerdictWitness;
    const { container } = render1({ witness: w });
    expect(container.querySelectorAll("thead th")).toHaveLength(4);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
  });

  it("7.6 no story entry omits the story sentences and links only", () => {
    const { container } = render1({ entry: undefined });
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector(".witness__why pre")).toBeNull();
    expect(container.textContent).not.toContain("A fixed coupon");
    expect(container.textContent).not.toContain("generator");
    expect(screen.getByRole("heading", { name: "One input, two answers." })).toBeTruthy();
    expect(container.querySelector("table")).not.toBeNull();
    expect(container.textContent).toContain("is annotated");
  });
});
