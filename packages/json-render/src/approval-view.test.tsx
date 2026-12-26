import { approval } from "@cuikit/registry/approval";
import type { Spec } from "@json-render/core";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { type ComponentEvent, createRegistry } from "./index.js";

const bind = (event: string) => ({
  action: "cuiEvent",
  params: { event, componentId: "deploy" },
});

const approvalSpec = (props: Record<string, unknown>): Spec => ({
  root: "deploy",
  elements: {
    deploy: {
      type: "Approval",
      props: {
        title: "Deploy?",
        description: "It replaces the running version.",
        status: "pending",
        ...props,
      },
      on: { approve: bind("approve"), decline: bind("decline") },
    },
  },
});

function renderApproval(props: Record<string, unknown>, loading = false) {
  const onAnswer = vi.fn<(event: ComponentEvent) => void>();
  const { registry, handlers } = createRegistry([approval], { onEvent: onAnswer });
  const view = (changes: Record<string, unknown>) => (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={approvalSpec(changes)} registry={registry} loading={loading} />
    </JSONUIProvider>
  );
  const { rerender } = render(view(props));
  return { onAnswer, send: (changes: Record<string, unknown>) => rerender(view(changes)) };
}

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-cui-slot="${name}"]`);
const slots = () =>
  [...document.querySelectorAll<HTMLElement>("[data-cui-slot]")].map(
    ({ dataset }) => dataset["cuiSlot"],
  );
const attributes = () => Object.fromEntries(Object.entries(slot("approval")?.dataset ?? {}));
const areDisabled = () =>
  screen.getAllByRole("button").map((button) => button.matches(":disabled"));

afterEach(cleanup);

describe("the parts of an approval", () => {
  it("have their names while the user can answer", () => {
    renderApproval({});

    expect(slots()).toEqual([
      "approval",
      "approval-title",
      "approval-description",
      "approval-actions",
      "approval-approve",
      "approval-decline",
      "approval-result",
    ]);
    expect(slot("approval-title")?.textContent).toBe("Deploy?");
    expect(slot("approval-description")?.textContent).toBe("It replaces the running version.");
    expect(slot("approval-approve")?.textContent).toBe("Approve");
    expect(slot("approval-decline")?.textContent).toBe("Decline");
    expect(slot("approval-result")?.textContent).toBe("");
  });

  it("have their names while the block streams, without a status or a tone", () => {
    renderApproval({ title: undefined }, true);

    expect(slots()).toEqual([
      "approval",
      "approval-placeholder",
      "approval-placeholder-title",
      "approval-placeholder-description",
      "approval-placeholder-actions",
    ]);
    expect(attributes()).toEqual({
      cuiSlot: "approval",
      cuiState: "streaming",
    });
  });

  it("have their names when the block cannot be shown", () => {
    renderApproval({ title: undefined });

    expect(slots()).toEqual(["approval", "approval-invalid"]);
    expect(attributes()).toEqual({ cuiSlot: "approval", cuiState: "invalid" });
  });
});

describe("the attributes of the outer element", () => {
  it.each([
    { props: {}, status: "pending", tone: "default" },
    { props: { tone: "danger" }, status: "pending", tone: "danger" },
    { props: { tone: "danger", status: "declined" }, status: "declined", tone: "danger" },
  ])("follow $props", ({ props, status, tone }) => {
    renderApproval(props);

    expect(attributes()).toEqual({
      cuiSlot: "approval",
      cuiState: "ready",
      cuiStatus: status,
      cuiTone: tone,
    });
    expect(slot("approval")).toBe(screen.getByRole("region", { name: "Deploy?" }));
  });
});

describe("an answer", () => {
  it.each(["Approve", "Decline"])("locks both buttons after a click on %s", async (name) => {
    const { onAnswer, send } = renderApproval({});
    const button = screen.getByRole("button", { name });

    await userEvent.click(button);
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    expect(areDisabled()).toEqual([true, true]);
    expect(onAnswer).toHaveBeenCalledTimes(1);

    send({ description: "Still waiting." });

    expect(slot("approval-description")?.textContent).toBe("Still waiting.");
    expect(areDisabled()).toEqual([true, true]);
  });

  it.each([
    { status: "answered", result: "Approved" },
    { status: "declined", result: "Declined" },
    { status: "expired", result: "Expired" },
  ])("is replaced by $result when the status is $status", async ({ status, result }) => {
    const { send } = renderApproval({});
    const record = slot("approval-result");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    send({ status });

    expect(screen.queryByRole("button")).toBeNull();
    expect(slot("approval-actions")).toBeNull();
    expect(slot("approval-result")).toBe(record);
    expect(record?.textContent).toBe(result);
    expect(record?.getAttribute("aria-live")).toBe("polite");

    send({ status: "pending" });

    expect(areDisabled()).toEqual([false, false]);
  });
});
