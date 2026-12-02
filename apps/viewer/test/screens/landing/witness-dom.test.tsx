import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { Landing } from "../../../src/screens/Landing.js";

const demoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../public/demo");

const EXPECTED =
  '<h2 class="witness__title">One input, two answers.</h2>' +
  '<p class="witness__opening">A fixed coupon of -100 cents. The spec says the total is 1799. With the bug it is 1899.</p>' +
  '<div class="witness__columns"><div class="witness__input"><p class="witness__label">The input</p>' +
  '<pre class="witness__code"><code>priceCart(\n  {\n    "coupon": {\n      "amountCents": -100,\n      "kind": "fixed",\n      "minSubtotalCents": 0\n    },\n    "lines": [\n      {\n        "quantity": 1,\n        "unitPriceCents": 1000\n      }\n    ],\n    "shipping": "standard",\n    "taxBps": 0\n  }\n)</code></pre></div>' +
  '<div class="witness__right"><div class="witness__panel"><table class="witness__table"><thead><tr><th scope="col">Field</th><th scope="col">Spec says</th><th scope="col">Bug gives</th><th scope="col" class="witness__differs"><span class="visually-hidden">Differs</span></th></tr></thead><tbody>' +
  '<tr><th scope="row"><code>discountCents</code></th><td><code>0</code></td><td data-differs="true"><code>-100</code></td><td class="witness__differs">≠</td></tr>' +
  '<tr><th scope="row"><code>shippingCents</code></th><td><code>799</code></td><td data-differs="false"><code>799</code></td><td class="witness__differs"></td></tr>' +
  '<tr><th scope="row"><code>subtotalCents</code></th><td><code>1000</code></td><td data-differs="false"><code>1000</code></td><td class="witness__differs"></td></tr>' +
  '<tr><th scope="row"><code>taxCents</code></th><td><code>0</code></td><td data-differs="false"><code>0</code></td><td class="witness__differs"></td></tr>' +
  '<tr><th scope="row"><code>totalCents</code></th><td><code>1799</code></td><td data-differs="true"><code>1899</code></td><td class="witness__differs">≠</td></tr>' +
  '</tbody></table><p class="witness__note">The spec\'s answer was confirmed by running the original code.</p></div>' +
  '<div class="witness__why"><h3 class="witness__subtitle">Why nobody noticed</h3>' +
  '<p class="witness__claim">1 test is annotated “Validates: Requirements 5.5, 7.3, 7.4”. It passed with the bug in place.</p>' +
  '<p class="witness__why-paragraph">Kiro wrote the code, the test and the annotation. The test checks that no field is negative. Its coupons come from a generator that starts at zero:</p>' +
  '<pre class="witness__code"><code>amountCents: fc.integer({ <strong class="witness__emphasis">min: 0</strong>, max: 10_000_000 }),</code></pre>' +
  '<p class="witness__why-paragraph">Another test does run a coupon of -100. It only checks that no validation error is thrown.</p>' +
  '<ul class="witness__links"><li><a href="https://github.com/aalvaropc/trick-or-test/blob/main/examples/pricing/test/helpers/arbitraries.ts#L37">test/helpers/arbitraries.ts, line 37</a></li>' +
  '<li><a href="https://github.com/aalvaropc/trick-or-test/blob/main/examples/pricing/test/validation.test.ts#L194">test/validation.test.ts, line 194</a></li>' +
  '<li><a href="https://github.com/aalvaropc/trick-or-test/commit/51dfc4dbdaa604a607a1530bcfb582e00bd6eccf">the commit Kiro made</a></li></ul></div></div></div>';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("WitnessBlock DOM", () => {
  it("25.2 the DOM of the Landing witness block for the committed story and Star is unchanged by the extraction", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const parts = String(input).split("/");
        const name = parts.at(-1) ?? "";
        const which = parts.at(-2) ?? "";
        return new Response(readFileSync(join(demoRoot, which, name), "utf8"), { status: 200 });
      }),
    );
    render(
      <RunProvider>
        <Landing />
      </RunProvider>,
    );
    await screen.findByRole("region", { name: "Replay" });
    const block = screen.getByRole("region", { name: "One input, two answers" });
    expect(block.innerHTML).toBe(EXPECTED);
  });
});
