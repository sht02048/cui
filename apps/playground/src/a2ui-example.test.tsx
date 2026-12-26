import type { ProcessableMessage } from "@a2ui/web_core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { A2uiExample } from "./a2ui-example.js";
import { openApproval, SURFACE_ID } from "./examples/a2ui-messages.js";

const brokenApproval: ProcessableMessage = {
  version: "1.0",
  updateComponents: {
    surfaceId: SURFACE_ID,
    components: [{ id: "broken", component: "Approval", title: "Delete it?", status: "huge" }],
  },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("draws the block of every other message when one message is wrong", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const [createSurface, ...rest] = openApproval;
  const messages = [createSurface, brokenApproval, ...rest].filter(
    (message) => message !== undefined,
  );

  render(<A2uiExample status="pending" tone="default" onAction={() => {}} messages={messages} />);

  expect(screen.getByRole("heading").textContent).toBe("Deploy to production?");
  expect(screen.getAllByRole("button")).toHaveLength(2);
  expect(error.mock.calls).toEqual([
    ["A2UI block error", expect.objectContaining({ block: "Approval", id: "broken" })],
  ]);
});
