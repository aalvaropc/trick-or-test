import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider, useRun } from "../../src/app/run-context.js";
import type { RunModel } from "../../src/loader/run-model.js";
import { Hunt } from "../../src/screens/Hunt.js";
import { PlainView } from "../../src/screens/PlainView.js";
import { Specimen } from "../../src/screens/Specimen.js";
import { Verdict } from "../../src/screens/Verdict.js";
import { fixtureRun } from "./verdict-harness.js";

function Loader({ value }: { value: RunModel }) {
  const { applyLoad } = useRun();
  useEffect(() => {
    applyLoad({ ok: true, value });
  }, [applyLoad, value]);
  return null;
}

const screens = [
  ["verdict", () => <Verdict />],
  ["hunt", () => <Hunt />],
  ["specimen", () => <Specimen mutantId="m1" />],
  ["plain", () => <PlainView />],
] as const;

const open = (screen: () => React.ReactNode) =>
  render(
    <RunProvider>
      <Loader value={fixtureRun()} />
      {screen()}
    </RunProvider>,
  );

const plainLink = (container: HTMLElement): HTMLAnchorElement[] =>
  [...container.querySelectorAll<HTMLAnchorElement>("nav a")].filter(
    (a) => a.textContent === "Plain view",
  );

afterEach(cleanup);

describe("Plain view link", () => {
  for (const [name, screen] of screens) {
    it(`33.12 every screen with a Run carries the link Plain view to #/plain: ${name}`, () => {
      const { container } = open(screen);
      const links = plainLink(container);
      expect(links).toHaveLength(1);
      expect(links[0]?.getAttribute("href")).toBe("#/plain");
    });
  }

  it("33.1 the link carries aria-current page on the Plain view only", () => {
    for (const [name, screen] of screens) {
      const { container } = open(screen);
      const current = [...container.querySelectorAll("nav a[aria-current]")];
      if (name === "plain") {
        expect(current.map((a) => a.textContent)).toEqual(["Plain view"]);
        expect(current[0]?.getAttribute("aria-current")).toBe("page");
      } else {
        expect(plainLink(container)[0]?.hasAttribute("aria-current")).toBe(false);
      }
      cleanup();
    }
  });
});
