import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { demoRun, fixtureRun, textBlocks } from "./verdict-harness.js";

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const open = (value: RunModel | undefined) =>
  render(
    <RunProvider>
      {value === undefined ? null : <Loader value={value} />}
      <PlainView />
    </RunProvider>,
  );

/** The bar's logo (bestiary-story 13.12): `svg.page__logo` inside `.page__header`. */
const isBarLogo = (svg: Element): boolean =>
  svg.matches("svg.page__logo") && svg.closest(".page__header") !== null;

afterEach(cleanup);

const runs = [
  ["the committed fixture", () => fixtureRun()],
  ["the demo run before", () => demoRun("before")],
  ["the demo run after", () => demoRun("after")],
] as const;

describe("Plain view sentences", () => {
  for (const [name, make] of runs) {
    it(`33.2 no sentence has more than 20 words and no exclamation mark for ${name}`, () => {
      const { container } = open(make());
      // The names of the killing tests are Data text, not sentences of the screen.
      const texts = textBlocks(container, "details li").map((entry) => entry.text);
      expect(texts.length).toBeGreaterThan(10);
      expect(texts.join(" ")).not.toContain("!");
      const long = texts
        .flatMap((text) => text.split(/(?<=[.?])\s+/))
        .filter((sentence) => sentence.trim().split(" ").length > 20);
      expect(long).toEqual([]);
    });

    it(`33.11 the screen draws no svg outside the bar's logo, no creature and no animation for ${name}`, () => {
      const { container } = open(make());
      expect([...container.querySelectorAll("svg")].filter((svg) => !isBarLogo(svg))).toHaveLength(
        0,
      );
      expect(container.querySelectorAll("[class*='creature']")).toHaveLength(0);
      expect(container.querySelectorAll("[style], animate, animateTransform, set")).toHaveLength(0);
      expect(container.querySelectorAll("table")).toHaveLength(1);
      expect(container.querySelector(".table-scroll > table")).not.toBeNull();
    });
  }
});
