import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { Landing } from "../../../src/screens/Landing.js";

const demoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../public/demo");
const STAR = "oath-7.4-negative-discount-allowed";
const OTHER = "oath-7.3-total-uses-subtotal";

type Json = Record<string, any>;
type RunFiles = { "mutation-report.json": Json; "verdict.json": Json };
type Edit = (files: { before: RunFiles; after: RunFiles }) => void;

const load = (which: string): RunFiles => ({
  "mutation-report.json": JSON.parse(
    readFileSync(join(demoRoot, which, "mutation-report.json"), "utf8"),
  ),
  "verdict.json": JSON.parse(readFileSync(join(demoRoot, which, "verdict.json"), "utf8")),
});

const serveEdited = (edit: Edit) => {
  const files = { before: load("before"), after: load("after") };
  edit(files);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const parts = String(input).split("/");
      const name = parts.at(-1) ?? "";
      const which = parts.at(-2) === "after" ? "after" : "before";
      if (name === "history.jsonl") {
        return new Response(readFileSync(join(demoRoot, which, name), "utf8"), { status: 200 });
      }
      return new Response(JSON.stringify(files[which][name as keyof RunFiles]), { status: 200 });
    }),
  );
};

const open = () =>
  render(
    <RunProvider>
      <Landing />
    </RunProvider>,
  );

const expectFallback = async () => {
  await screen.findByText(/Open the full report:/);
  // Give a late state change the chance to show the Replay before checking its absence.
  await act(async () => {
    await Promise.resolve();
  });
  expect(screen.queryByRole("region", { name: "Replay" })).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "We planted a bug. All the tests still pass.",
  );
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Landing error views", () => {
  it("2.10 the unedited demo draws the Replay", async () => {
    serveEdited(() => {});
    open();
    expect(await screen.findByRole("region", { name: "Replay" })).toBeTruthy();
  });

  it("2.10 a failed fetch shows the fallback headline and no Replay", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    open();
    await screen.findByRole("alert");
    await expectFallback();
  });

  it("2.10 invalid content shows the fallback headline and no Replay", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{ not json", { status: 200 })),
    );
    open();
    await screen.findByRole("alert");
    await expectFallback();
  });

  it("2.10 a run slower than 5 seconds shows the fallback headline and no Replay", async () => {
    vi.useFakeTimers();
    serveEdited(() => {});
    const served = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (input: string | URL | Request) =>
          new Promise<Response>((resolve) => {
            setTimeout(() => resolve(served(input)), 6_000);
          }),
      ),
    );
    open();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(screen.getByText(/Open the full report:/)).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(screen.getByText(/Open the full report:/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Replay" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "We planted a bug. All the tests still pass.",
    );
  });

  it("2.10 no Star shows the fallback headline and no Replay", async () => {
    serveEdited(({ before }) => {
      for (const m of before["verdict.json"].mutants) if (m.id === STAR) m.status = "Killed";
    });
    open();
    await expectFallback();
  });

  it("2.10 two Stars show the fallback headline and no Replay", async () => {
    serveEdited(({ before }) => {
      for (const m of before["verdict.json"].mutants) if (m.id === OTHER) m.status = "Survived";
    });
    open();
    await expectFallback();
  });

  it("2.10 M equal to 0 shows the fallback headline and no Replay", async () => {
    serveEdited(({ before, after }) => {
      after["verdict.json"].baselineTests = before["verdict.json"].baselineTests;
    });
    open();
    await expectFallback();
  });

  it("2.10 an empty baselineTests shows the fallback headline and no Replay", async () => {
    serveEdited(({ before }) => {
      before["verdict.json"].baselineTests = [];
    });
    open();
    await expectFallback();
  });

  it("2.10 a missing requirement shows the fallback headline and no Replay", async () => {
    serveEdited(({ before }) => {
      before["verdict.json"].requirements = [];
    });
    open();
    await expectFallback();
  });

  it("2.10 a location with no line shows the fallback headline and no Replay", async () => {
    serveEdited(({ before }) => {
      for (const file of Object.values<Json>(before["mutation-report.json"].files)) {
        for (const m of file.mutants) if (m.id === STAR) m.location.start.line = 0;
      }
    });
    open();
    await expectFallback();
  });
});
