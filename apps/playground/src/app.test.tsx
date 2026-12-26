import { cleanup, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "./app.js";

const example = (renderer: string) => within(screen.getByRole("article", { name: renderer }));

const loggedActions = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .slice(1)
        .map((cell) => cell.textContent),
    );

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the playground", () => {
  it("logs one line for each button, in the order of the clicks", async () => {
    render(<App />);

    for (const renderer of ["A2UI", "json-render"]) {
      for (const name of ["Deploy", "Not now"]) {
        await userEvent.click(example(renderer).getByRole("button", { name }));
      }
    }

    expect(loggedActions()).toEqual([
      ["A2UI", "approve", "root"],
      ["A2UI", "decline", "root"],
      ["json-render", "approve", "deploy-approval"],
      ["json-render", "decline", "deploy-approval"],
    ]);
  });

  it("logs the time of the click", async () => {
    vi.setSystemTime("2026-01-02T03:04:05Z");
    render(<App />);

    await userEvent.click(example("A2UI").getByRole("button", { name: "Deploy" }));

    expect(screen.getByRole("time").getAttribute("datetime")).toBe("2026-01-02T03:04:05.000Z");
  });

  it.each(["A2UI", "json-render"])("applies the status to %s and back", async (renderer) => {
    render(<App />);
    const areDisabled = () =>
      example(renderer)
        .getAllByRole("button")
        .map((button) => button.matches(":disabled"));

    expect(areDisabled()).toEqual([false, false]);

    for (const status of ["answered", "declined", "expired"]) {
      await userEvent.click(screen.getByRole("radio", { name: status }));
      expect(areDisabled()).toEqual([true, true]);
    }

    await userEvent.click(screen.getByRole("radio", { name: "pending" }));
    expect(areDisabled()).toEqual([false, false]);
  });
});
