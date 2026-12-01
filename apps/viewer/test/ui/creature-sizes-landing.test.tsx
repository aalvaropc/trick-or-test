import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider } from "../../src/app/run-context.js";
import { Landing } from "../../src/screens/Landing.js";

const demoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../public/demo");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Landing creature size", () => {
  it("3.1 the Landing svg has width and height equal to the specimenPlate size", async () => {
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
    const svgs = document.querySelectorAll(".replay__plate svg");
    expect(svgs).toHaveLength(1);
    const svg = svgs[0] as Element;
    // 320 is the specimenPlate row of the sizes table (bestiary-viewer 13.18).
    expect(svg.getAttribute("width")).toBe("320");
    expect(svg.getAttribute("height")).toBe("320");
  });
});
