import { describe, expect, it } from "vitest";
import { plateChange } from "../../../src/screens/landing/plate-change.js";

describe("plateChange", () => {
  it("52.1 Broken to Unnoticed is the wake", () => {
    expect(plateChange("broken", "unnoticed")).toBe("wake");
  });

  it("52.2 Unnoticed to Caught is the decay", () => {
    expect(plateChange("unnoticed", "caught")).toBe("decay");
  });

  it("52.4 Broken to Caught is none", () => {
    expect(plateChange("broken", "caught")).toBe("none");
  });

  it("52.4 the backward pairs are none", () => {
    expect(plateChange("unnoticed", "broken")).toBe("none");
    expect(plateChange("caught", "unnoticed")).toBe("none");
    expect(plateChange("caught", "broken")).toBe("none");
  });

  it("52.4 the equal pairs are none", () => {
    expect(plateChange("broken", "broken")).toBe("none");
    expect(plateChange("unnoticed", "unnoticed")).toBe("none");
    expect(plateChange("caught", "caught")).toBe("none");
  });
});
