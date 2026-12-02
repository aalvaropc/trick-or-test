import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { Landing } from "../../../src/screens/Landing.js";
import { RunSwitch } from "../../../src/screens/verdict/RunSwitch.js";

afterEach(cleanup);

describe("21 the run switch", () => {
  it("21.3 two links in the order before the hunt, after the hunt with the targets of the routes", () => {
    const { container } = render(<RunSwitch origin="before" />);
    const links = [...container.querySelectorAll("a")];
    expect(links.map((a) => a.textContent)).toEqual(["before the hunt", "after the hunt"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#/demo/before", "#/demo/after"]);
    expect(container.querySelector("button")).toBeNull();
  });

  it("21.3 the open one has aria-current true and the other none", () => {
    const after = render(<RunSwitch origin="after" />);
    const [first, second] = [...after.container.querySelectorAll("a")];
    expect(first?.getAttribute("aria-current")).toBeNull();
    expect(second?.getAttribute("aria-current")).toBe("true");
    cleanup();
    const before = render(<RunSwitch origin="before" />);
    const [one, two] = [...before.container.querySelectorAll("a")];
    expect(one?.getAttribute("aria-current")).toBe("true");
    expect(two?.getAttribute("aria-current")).toBeNull();
  });

  it("21.3 no origin draws no switch", () => {
    const { container } = render(<RunSwitch origin={undefined} />);
    expect(container.innerHTML).toBe("");
  });

  it("21.7 the Landing keeps exactly one link of each name", () => {
    render(
      <RunProvider>
        <Landing />
      </RunProvider>,
    );
    expect(screen.getAllByRole("link", { name: "before the hunt" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "after the hunt" })).toHaveLength(1);
  });
});
