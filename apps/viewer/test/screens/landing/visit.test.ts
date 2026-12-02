import { describe, expect, it, vi } from "vitest";

describe("Visit flag of the Landing creature", () => {
  it("51.2 the flag is false at the start and true after markCreatureDrawn", async () => {
    vi.resetModules();
    const visit = await import("../../../src/screens/landing/visit.js");
    expect(visit.creatureDrawnThisVisit()).toBe(false);
    visit.markCreatureDrawn();
    expect(visit.creatureDrawnThisVisit()).toBe(true);
  });

  it("51.2 marking twice keeps the flag true", async () => {
    vi.resetModules();
    const visit = await import("../../../src/screens/landing/visit.js");
    visit.markCreatureDrawn();
    visit.markCreatureDrawn();
    expect(visit.creatureDrawnThisVisit()).toBe(true);
  });

  it("51.2 a fresh module through vi.resetModules resets the flag (a reload starts a new Visit)", async () => {
    vi.resetModules();
    const first = await import("../../../src/screens/landing/visit.js");
    first.markCreatureDrawn();
    vi.resetModules();
    const second = await import("../../../src/screens/landing/visit.js");
    expect(second.creatureDrawnThisVisit()).toBe(false);
  });
});
