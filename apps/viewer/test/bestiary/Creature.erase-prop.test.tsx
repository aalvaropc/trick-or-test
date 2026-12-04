import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Creature } from "../../src/bestiary/Creature.js";

const mutant = {
  file: "src/price.ts",
  location: { start: { line: 74 } },
  original: "Math.max(0, d)",
  replacement: "d",
};

type Settle = { resolve: () => void; reject: () => void };

let settles: Settle[] = [];
let names: string[] = [];

/** `getAnimations` of Chromium, reduced to what the Viewer reads: a name and `finished`. */
function stubAnimations(available = true): void {
  settles = [];
  names = ["erase-to-bones"];
  if (!available) return;
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value(this: Element) {
      if (this.querySelector("[data-kind]") === null) return [];
      if (!this.classList.contains("creature--erasing")) return [];
      return names.map((animationName) => {
        let settle: Settle = { resolve: () => undefined, reject: () => undefined };
        const finished = new Promise<void>((resolve, reject) => {
          settle = { resolve, reject };
        });
        settles.push(settle);
        return { animationName, finished };
      });
    },
  });
}

function stubMatchMedia(reduce: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query === "(prefers-reduced-motion: reduce)",
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const flush = () => act(async () => {});

beforeEach(() => {
  stubMatchMedia(false);
  stubAnimations();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "getAnimations");
});

const draw = (props: { erase?: boolean; onErased?: () => void } = {}, seed = "a") => (
  <Creature
    species="Oathbreaker"
    seed={seed}
    state="survivor"
    mutant={mutant}
    place="specimenPlate"
    {...props}
  />
);

describe("erase-on-switch: the erase asked of a creature", () => {
  it("1.14 without the erase prop the creature draws as before, with no erasing class", () => {
    const { container } = render(draw());
    expect(container.querySelector(".creature")?.className).toBe("creature");
  });

  it("1.2 erase gives the creature the erasing class and keeps its survivor drawing", async () => {
    const { container, rerender } = render(draw({ erase: false }));
    rerender(draw({ erase: true, onErased: () => undefined }));
    await flush();
    expect(container.querySelector(".creature")?.className).toBe("creature creature--erasing");
    expect(container.querySelector("svg title")?.textContent).toContain("survivor");
  });

  it("1.3 1.5 onErased is called once, when the erase animation has finished", async () => {
    const onErased = vi.fn();
    render(draw({ erase: true, onErased }));
    await flush();
    expect(settles.length).toBeGreaterThan(0);
    expect(onErased).not.toHaveBeenCalled();
    await act(async () => {
      for (const s of settles) s.resolve();
    });
    expect(onErased).toHaveBeenCalledTimes(1);
  });

  it("1.4 the erasing class holds after the animation has finished", async () => {
    vi.useFakeTimers();
    const { container } = render(draw({ erase: true, onErased: () => undefined }));
    await flush();
    await act(async () => {
      for (const s of settles) s.resolve();
      vi.advanceTimersByTime(5000);
    });
    expect(container.querySelector(".creature--erasing")).not.toBeNull();
  });

  it("1.5 a cancelled animation also ends the erase", async () => {
    const onErased = vi.fn();
    render(draw({ erase: true, onErased }));
    await flush();
    await act(async () => {
      for (const s of settles) s.reject();
    });
    expect(onErased).toHaveBeenCalledTimes(1);
  });

  it("1.5 only animations named erase-to-bones are waited for", async () => {
    names = ["erase-to-bones", "screen-out"];
    const onErased = vi.fn();
    render(draw({ erase: true, onErased }));
    await flush();
    await act(async () => {
      settles[0]?.resolve();
    });
    expect(onErased).toHaveBeenCalledTimes(1);
  });

  it("1.5 without getAnimations onErased is called at once", async () => {
    Reflect.deleteProperty(Element.prototype, "getAnimations");
    const onErased = vi.fn();
    render(draw({ erase: true, onErased }));
    await flush();
    expect(onErased).toHaveBeenCalledTimes(1);
  });

  it("1.9 under reduced motion there is no erasing class and onErased is called at once", async () => {
    stubMatchMedia(true);
    const onErased = vi.fn();
    const { container } = render(draw({ erase: true, onErased }));
    await flush();
    expect(container.querySelector(".creature--erasing")).toBeNull();
    expect(onErased).toHaveBeenCalledTimes(1);
  });

  it("1.8 while another creature erases, a second erase does not start and onErased is called at once", async () => {
    const first = render(draw({ erase: true, onErased: () => undefined }, "a"));
    await flush();
    const onErased = vi.fn();
    const second = render(draw({ erase: true, onErased }, "b"));
    await flush();
    expect(first.container.querySelectorAll(".creature--erasing")).toHaveLength(1);
    expect(second.container.querySelectorAll(".creature--erasing")).toHaveLength(0);
    expect(onErased).toHaveBeenCalledTimes(1);
  });

  it("1.8 once the erasing creature is gone, another may erase", async () => {
    const first = render(draw({ erase: true, onErased: () => undefined }, "a"));
    await flush();
    first.unmount();
    const second = render(draw({ erase: true, onErased: () => undefined }, "b"));
    await flush();
    expect(second.container.querySelectorAll(".creature--erasing")).toHaveLength(1);
  });

  it("1.8 a creature that turns killed while the asked erase holds starts no second animation", async () => {
    const first = render(draw({ erase: true, onErased: () => undefined }, "a"));
    await flush();
    const second = render(draw({}, "b"));
    second.rerender(
      <Creature
        species="Oathbreaker"
        seed="b"
        state="killed"
        mutant={mutant}
        place="specimenPlate"
      />,
    );
    await flush();
    expect(first.container.querySelectorAll(".creature--erasing")).toHaveLength(1);
    expect(second.container.querySelectorAll(".creature--erasing")).toHaveLength(0);
  });
});
