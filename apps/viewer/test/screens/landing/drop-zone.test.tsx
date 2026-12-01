import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { RunProvider } from "../../../src/app/run-context.js";
import { LoadYourOwnRun } from "../../../src/screens/landing/LoadYourOwnRun.js";

const setup = () =>
  render(
    <RunProvider>
      <LoadYourOwnRun />
    </RunProvider>,
  );

const zone = () => screen.getByRole("region", { name: "Load a run" });

afterEach(cleanup);

describe("LoadYourOwnRun drop zone", () => {
  it("6.9 the block holds the heading, the fixed sentence, the drop zone and the file-name line, in that order", () => {
    const { container } = setup();
    const block = container.querySelector("section.load-run");
    expect(block).not.toBeNull();
    const kids = Array.from(block?.children ?? []);
    expect(kids[0]?.tagName).toBe("H2");
    expect(kids[0]?.textContent).toBe("Load your own run.");
    expect(kids[1]?.textContent).toBe(
      "Run Trick or Test on your project, then drop its files here.",
    );
    expect(kids[2]).toBe(zone());
    const last = kids[kids.length - 1];
    expect(last?.textContent).toBe(
      "mutation-report.json is required. verdict.json and history.jsonl are optional.",
    );
  });

  it("6.9 the region keeps the accessible name Load a run and the three drop zone texts are unchanged", () => {
    const { container } = setup();
    const region = zone();
    expect(
      within(region).getByText("Drop a report, a verdict or a history file here."),
    ).toBeDefined();
    expect(within(region).getByRole("button", { name: "Choose files" })).toBeDefined();
    expect(container.textContent).toContain("Your files never leave the browser.");
  });

  it("6.9 the three file names are in Inline_Code", () => {
    const { container } = setup();
    const codes = Array.from(container.querySelectorAll(".load-run__files code")).map(
      (code) => code.textContent,
    );
    expect(codes).toEqual(["mutation-report.json", "verdict.json", "history.jsonl"]);
  });

  it("10.4 the picker is a button.button named Choose files with a hidden native input and is the only tab stop of the zone, located by role and not by counting stops from the top", async () => {
    const user = userEvent.setup();
    setup();
    const region = zone();
    const picker = within(region).getByRole("button", { name: "Choose files" });
    expect(picker.matches("button.button")).toBe(true);
    const input = within(region).getByTestId("file-input") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.hidden).toBe(true);
    const stops = region.querySelectorAll(
      "button, a[href], input:not([hidden]), select, textarea, [tabindex]",
    );
    expect(Array.from(stops)).toEqual([picker]);
    await user.tab();
    expect(document.activeElement).toBe(picker);
  });

  it("10.4 dragging sets and clears data-dragging", () => {
    setup();
    const region = zone();
    expect(region.getAttribute("data-dragging")).toBeNull();
    fireEvent.dragOver(region);
    expect(region.getAttribute("data-dragging")).toBe("true");
    fireEvent.dragLeave(region);
    expect(region.getAttribute("data-dragging")).toBeNull();
  });
});
