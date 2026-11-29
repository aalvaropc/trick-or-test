import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CriterionText } from "../../src/text/InlineCode.js";

afterEach(cleanup);

describe("CriterionText", () => {
  it("15.6 renders one code element per Backtick_Run and text elsewhere", () => {
    const { container } = render(<p>{<CriterionText text="Use `min` and `max` here" />}</p>);
    const codes = [...container.querySelectorAll("code")];
    expect(codes.map((c) => c.textContent)).toEqual(["min", "max"]);
    expect(container.querySelector("p")?.textContent).toBe("Use min and max here");
  });

  it("15.6 a text without backticks has no code element", () => {
    const { container } = render(<p>{<CriterionText text="plain text" />}</p>);
    expect(container.querySelector("code")).toBeNull();
    expect(container.textContent).toBe("plain text");
  });

  it("15.7 an unpaired backtick stays visible as text", () => {
    const { container } = render(<p>{<CriterionText text="a ` b" />}</p>);
    expect(container.querySelector("code")).toBeNull();
    expect(container.textContent).toBe("a ` b");
  });

  it("15.8 markup characters show literally and create no elements", () => {
    const { container } = render(<p>{<CriterionText text="x <b>bold</b> `<i>y</i>`" />}</p>);
    expect(container.querySelector("b")).toBeNull();
    expect(container.querySelector("i")).toBeNull();
    expect(container.querySelector("code")?.textContent).toBe("<i>y</i>");
    expect(container.textContent).toBe("x <b>bold</b> <i>y</i>");
  });
});
