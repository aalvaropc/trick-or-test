import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { LoadYourOwnRun } from "../../../src/screens/landing/LoadYourOwnRun.js";

afterEach(cleanup);

describe("LoadYourOwnRun privacy statement", () => {
  it("6.9 the statement that files never leave the browser is visible", () => {
    render(
      <RunProvider>
        <LoadYourOwnRun />
      </RunProvider>,
    );
    const statement = screen.getByText("Your files never leave the browser.");
    expect(statement.hidden).toBe(false);
    expect(statement.closest("[hidden], [aria-hidden='true']")).toBeNull();
  });
});
