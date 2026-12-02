import { describe, expect, it } from "vitest";
import { fnv1a32 } from "../../src/bestiary/prng.js";

describe("fnv1a32", () => {
  it("37.5 fnv1a32 matches the published FNV-1a 32-bit vectors", () => {
    expect(fnv1a32("")).toBe(0x811c9dc5);
    expect(fnv1a32("a")).toBe(0xe40c292c);
    expect(fnv1a32("foobar")).toBe(0xbf9cf968);
  });

  it("37.5 fnv1a32 is deterministic", () => {
    const id = "oath-4.3-threshold-before-coupon";
    expect(fnv1a32(id)).toBe(fnv1a32(id));
    expect(fnv1a32(id)).not.toBe(fnv1a32(`${id}x`));
  });
});
