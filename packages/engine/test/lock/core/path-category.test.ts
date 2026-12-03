import { describe, expect, it } from "vitest";
import { categorisePath, type PathView, reportPath } from "../../../src/lock/core/path-category.js";

const view: PathView = {
  lockRoot: "/proj",
  locked: new Set([
    "/proj/test/a.test.ts",
    "/proj/test/helpers/arbitraries.ts",
    "/proj/.kiro/hooks/lock-stop.json",
    "/proj/packages/engine/launcher/lock-launch.mjs",
    "/srv/shared/helpers.ts",
  ]),
  ownFiles: new Set(["/proj/packages/engine/launcher/lock-launch.mjs"]),
};

describe("categorisePath", () => {
  it("3.13 the folder .trickortest itself is lock-folder", () => {
    expect(categorisePath("/proj/.trickortest", view)).toBe("lock-folder");
  });

  it("3.13 the folder .trickortest/lock itself is lock-folder", () => {
    expect(categorisePath("/proj/.trickortest/lock", view)).toBe("lock-folder");
  });

  it("3.13 another folder of .trickortest is free", () => {
    expect(categorisePath("/proj/.trickortest/x", view)).toBe("free");
    expect(categorisePath("/proj/.trickortest/x/y.txt", view)).toBe("free");
  });

  it("4.19 a name that only begins like .trickortest is free", () => {
    expect(categorisePath("/proj/.trickortest-old", view)).toBe("free");
    expect(categorisePath("/proj/.trickortest/locks", view)).toBe("free");
  });

  it("2.11 every path below .trickortest/lock/ is own", () => {
    expect(categorisePath("/proj/.trickortest/lock/manifest.copy.json", view)).toBe("own");
    expect(categorisePath("/proj/.trickortest/lock/store/abc", view)).toBe("own");
    expect(categorisePath("/proj/.trickortest/lock/rejected/abc", view)).toBe("own");
    expect(categorisePath("/proj/.trickortest/lock/hooks.lock", view)).toBe("own");
    expect(categorisePath("/proj/.trickortest/lock/log.jsonl", view)).toBe("own");
  });

  it("2.11 every path under .kiro/hooks/ is own, listed or not", () => {
    expect(categorisePath("/proj/.kiro/hooks/lock-stop.json", view)).toBe("own");
    expect(categorisePath("/proj/.kiro/hooks/new-hook.json", view)).toBe("own");
    expect(categorisePath("/proj/.kiro/hooks/sub/deep.json", view)).toBe("own");
  });

  it("2.11 the folder .kiro/hooks itself and a name that only begins like it are not own", () => {
    expect(categorisePath("/proj/.kiro/hooks", view)).toBe("free");
    expect(categorisePath("/proj/.kiro/hooksx/a.json", view)).toBe("free");
  });

  it("2.11 the Launcher, the Lock_Config and the Manifest are own", () => {
    expect(categorisePath("/proj/packages/engine/launcher/lock-launch.mjs", view)).toBe("own");
    expect(categorisePath("/proj/trickortest.lock.json", view)).toBe("own");
    expect(categorisePath("/proj/trickortest.manifest.json", view)).toBe("own");
  });

  it("2.11 own wins over locked", () => {
    expect(view.locked.has("/proj/.kiro/hooks/lock-stop.json")).toBe(true);
    expect(categorisePath("/proj/.kiro/hooks/lock-stop.json", view)).toBe("own");
  });

  it("1.2 a Closure member that is not own is locked", () => {
    expect(categorisePath("/proj/test/a.test.ts", view)).toBe("locked");
    expect(categorisePath("/proj/test/helpers/arbitraries.ts", view)).toBe("locked");
  });

  it("1.8 a file under a Test_Folder that the Manifest does not list is free", () => {
    expect(categorisePath("/proj/test/new.test.ts", view)).toBe("free");
  });

  it("1.13 a path outside the Lock_Root is neither locked nor own", () => {
    expect(categorisePath("/srv/other/test/a.test.ts", view)).toBe("free");
    expect(categorisePath("/srv/other/trickortest.manifest.json", view)).toBe("free");
    expect(categorisePath("/srv/other/.kiro/hooks/a.json", view)).toBe("free");
  });

  it("1.13 a path outside the Lock_Root that the Closure lists is locked", () => {
    expect(categorisePath("/srv/shared/helpers.ts", view)).toBe("locked");
  });
});

describe("reportPath", () => {
  it("1.7 a path inside the Lock_Root is reported relative to it", () => {
    expect(reportPath("/proj/test/a.test.ts", "/proj")).toBe("test/a.test.ts");
    expect(reportPath("/proj/.trickortest", "/proj")).toBe(".trickortest");
  });

  it("1.7 the Lock_Root itself is reported as .", () => {
    expect(reportPath("/proj", "/proj")).toBe(".");
  });

  it("1.13 a path outside the Lock_Root is reported by its absolute path", () => {
    expect(reportPath("/srv/shared/helpers.ts", "/proj")).toBe("/srv/shared/helpers.ts");
    expect(reportPath("/projector/a.ts", "/proj")).toBe("/projector/a.ts");
  });
});
