// Feature: bestiary-story, Property 48: A screen change runs the page update exactly once
// Property 48: A screen change runs the page update exactly once. Validates: Requirements 50.2, 50.4, 50.5, 50.6, 50.7, 50.9, 53.1
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { ScreenId } from "../../src/app/ScreenFrame.js";
import { screenOfRoute } from "../../src/app/screen-of-route.js";
import { startScreenTransition } from "../../src/app/screen-transition.js";
import type { Route } from "../../src/router/routes.js";

const screenArb = fc.constantFrom<ScreenId>(
  "landing",
  "verdict",
  "specimen",
  "hunt",
  "plain",
  "bestiary",
);
const behaviourArb = fc.constantFrom("runs", "skips", "throws", "runs-then-throws", "runs-twice");

const routeArb: fc.Arbitrary<Route> = fc.oneof(
  fc.constant<Route>({ kind: "landing" }),
  fc.constantFrom<Route>({ kind: "demo", which: "before" }, { kind: "demo", which: "after" }),
  fc.string({ minLength: 1 }).map((mutantId): Route => ({ kind: "specimen", mutantId })),
  fc.constant<Route>({ kind: "hunt" }),
  fc.constant<Route>({ kind: "plain" }),
  fc.constant<Route>({ kind: "verdict" }),
  fc.constant<Route>({ kind: "bestiary" }),
);

const EXPECTED: Record<Route["kind"], ScreenId> = {
  landing: "landing",
  demo: "landing",
  specimen: "specimen",
  hunt: "hunt",
  plain: "plain",
  verdict: "verdict",
  bestiary: "bestiary",
};

function makeDoc(behaviour: string) {
  let calls = 0;
  const doc = {
    startViewTransition: (callback: () => void) => {
      calls += 1;
      if (behaviour !== "skips" && behaviour !== "throws") callback();
      if (behaviour === "runs-twice") callback();
      if (behaviour === "throws" || behaviour === "runs-then-throws") throw new Error("boom");
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
      };
    },
  };
  return { doc, calls: () => calls };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Property 48", () => {
  it("50.7 update runs exactly once, nothing throws, and the API is used only when allowed", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(screenArb, { nil: undefined }),
        screenArb,
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        behaviourArb,
        async (from, to, hasApi, reduced, animate, behaviour) => {
          const stub = makeDoc(behaviour);
          const doc = hasApi ? stub.doc : {};
          let runs = 0;
          expect(() =>
            startScreenTransition({
              from,
              to,
              update: () => {
                runs += 1;
              },
              doc,
              reduced,
              animate,
            }),
          ).not.toThrow();
          await settle();
          expect(runs).toBe(1);
          const expectedCall = from !== undefined && from !== to && hasApi && !reduced && animate;
          expect(stub.calls()).toBe(expectedCall ? 1 : 0);
        },
      ),
    );
  });

  it("50.6 over any sequence of routes the runs equal the changes and the last state is the last route", () => {
    fc.assert(
      fc.property(
        fc.array(routeArb, { minLength: 1, maxLength: 12 }),
        behaviourArb,
        (routes, behaviour) => {
          const stub = makeDoc(behaviour === "skips" ? "runs" : behaviour);
          let current: Route = { kind: "landing" };
          let shown: Route = current;
          let runs = 0;
          for (const next of routes) {
            const previous = current;
            current = next;
            startScreenTransition({
              from: screenOfRoute(previous),
              to: screenOfRoute(next),
              update: () => {
                runs += 1;
                shown = current;
              },
              doc: stub.doc,
              reduced: false,
              animate: true,
            });
          }
          expect(runs).toBe(routes.length);
          expect(shown).toBe(routes[routes.length - 1]);
        },
      ),
    );
  });

  it("50.5 screenOfRoute gives the screen id of the route kind", () => {
    fc.assert(
      fc.property(routeArb, (route) => {
        expect(screenOfRoute(route)).toBe(EXPECTED[route.kind]);
      }),
    );
  });
});
