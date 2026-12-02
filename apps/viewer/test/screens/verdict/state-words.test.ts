// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { CreatureLink } from "../../../src/bestiary/CreatureLink.js";
import type { CreatureState } from "../../../src/bestiary/state.js";
import { STATE_WORDS } from "../../../src/screens/verdict/state-words.js";

afterEach(cleanup);

describe("state words", () => {
  it("15.4 the state words equal the text CreatureLink draws for survivor, in the dark and killed", () => {
    const states: CreatureState[] = ["survivor", "in-the-dark", "killed"];
    for (const state of states) {
      const { container, unmount } = render(
        createElement(CreatureLink, {
          mutantId: `id-${state}`,
          species: "Borderling",
          state,
          mutant: { file: "src/cart.ts", location: { start: { line: 1 } } },
          place: "sealCreature",
        }),
      );
      const label = container.querySelector(".creature-link__label");
      expect(label?.textContent).toBe(STATE_WORDS[state]);
      unmount();
    }
  });
});
