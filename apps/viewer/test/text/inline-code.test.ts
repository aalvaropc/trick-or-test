import { describe, expect, it } from "vitest";
import { joinInlineCode, splitInlineCode } from "../../src/text/inline-code.js";

describe("splitInlineCode", () => {
  it("15.6 a Backtick_Run becomes a code part without its backticks", () => {
    expect(splitInlineCode("`min`")).toEqual([{ kind: "code", value: "min" }]);
  });

  it("15.6 text around a Backtick_Run stays a text part", () => {
    expect(splitInlineCode("use `min` here")).toEqual([
      { kind: "text", value: "use " },
      { kind: "code", value: "min" },
      { kind: "text", value: " here" },
    ]);
  });

  it("15.6 several Backtick_Runs are read from left to right without overlap", () => {
    expect(splitInlineCode("`a` and `b`")).toEqual([
      { kind: "code", value: "a" },
      { kind: "text", value: " and " },
      { kind: "code", value: "b" },
    ]);
  });

  it("15.7 a lone backtick stays literal text", () => {
    expect(splitInlineCode("a ` b")).toEqual([{ kind: "text", value: "a ` b" }]);
  });

  it("15.7 an unclosed backtick stays literal text", () => {
    expect(splitInlineCode("a `b` c `d")).toEqual([
      { kind: "text", value: "a " },
      { kind: "code", value: "b" },
      { kind: "text", value: " c `d" },
    ]);
  });

  it("15.7 two adjacent backticks stay literal text", () => {
    expect(splitInlineCode("a `` b")).toEqual([{ kind: "text", value: "a `` b" }]);
  });

  it("15.8 markdown outside a run is not interpreted", () => {
    expect(splitInlineCode("**bold** [link](x) # h")).toEqual([
      { kind: "text", value: "**bold** [link](x) # h" },
    ]);
  });

  it("15.8 HTML outside a run is not interpreted", () => {
    expect(splitInlineCode("<b>x</b> `y`")).toEqual([
      { kind: "text", value: "<b>x</b> " },
      { kind: "code", value: "y" },
    ]);
  });

  it("15.8 markdown and HTML inside a run stay literal", () => {
    expect(splitInlineCode("`**a** <i>b</i>`")).toEqual([
      { kind: "code", value: "**a** <i>b</i>" },
    ]);
  });

  it("15.6 empty text gives no parts", () => {
    expect(splitInlineCode("")).toEqual([]);
  });
});

describe("joinInlineCode", () => {
  it("15.6 code parts are joined with their backticks", () => {
    expect(
      joinInlineCode([
        { kind: "text", value: "use " },
        { kind: "code", value: "min" },
      ]),
    ).toBe("use `min`");
  });

  it("15.7 joining the split of a text with stray backticks gives the text back", () => {
    const text = "a`` `b` ` `c";
    expect(joinInlineCode(splitInlineCode(text))).toBe(text);
  });

  it("15.6 joining no parts gives an empty string", () => {
    expect(joinInlineCode([])).toBe("");
  });
});
