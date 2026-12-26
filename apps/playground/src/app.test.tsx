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
  it.each([
    { button: "Deploy", event: "approve" },
    { button: "Not now", event: "decline" },
  ])("logs $event from each renderer, in the order of the clicks", async ({ button, event }) => {
    render(<App />);

    for (const renderer of ["A2UI", "json-render"]) {
      await userEvent.click(example(renderer).getByRole("button", { name: button }));
    }

    expect(loggedActions()).toEqual([
      ["A2UI", event, "root"],
      ["json-render", event, "deploy-approval"],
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
    await userEvent.click(example(renderer).getByRole("button", { name: "Deploy" }));

    for (const [status, result] of [
      ["answered", "Approved"],
      ["declined", "Declined"],
      ["expired", "Expired"],
    ] as const) {
      await userEvent.click(screen.getByRole("radio", { name: status }));
      expect(example(renderer).getByText(result)).toBeDefined();
      expect(example(renderer).queryByRole("button")).toBeNull();
    }

    await userEvent.click(screen.getByRole("radio", { name: "pending" }));
    expect(
      example(renderer)
        .getAllByRole("button")
        .map((button) => button.matches(":disabled")),
    ).toEqual([false, false]);
  });

  it.each(["A2UI", "json-render"])("applies the tone to %s", async (renderer) => {
    render(<App />);
    const tone = () => example(renderer).getByRole("region").dataset["cuiTone"];
    expect(tone()).toBe("default");

    await userEvent.click(screen.getByRole("radio", { name: "danger" }));

    expect(tone()).toBe("danger");
  });

  it("switches the page to the dark theme and back", async () => {
    render(<App />);

    await userEvent.click(screen.getByRole("radio", { name: "dark" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    await userEvent.click(screen.getByRole("radio", { name: "light" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
