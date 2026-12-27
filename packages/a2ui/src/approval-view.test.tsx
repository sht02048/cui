import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor } from "@a2ui/web_core";
import { approval } from "@cuikit/registry/approval";
import { act, cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createCatalog, setStreaming } from "./index.js";

const surfaceId = "chat";
const { catalog } = createCatalog([approval], {
  catalogId: "https://example.com/catalogs/chat/v1.json",
});

function openApproval(props: Record<string, unknown>) {
  const onAnswer = vi.fn<ActionListener>();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog], onAnswer);
  const update = (changes: Record<string, unknown>) =>
    processor.processMessages([
      {
        version: "1.0",
        updateComponents: {
          surfaceId,
          components: [
            {
              id: "root",
              component: "Approval",
              title: "Deploy?",
              description: "It replaces the running version.",
              status: "pending",
              ...changes,
            },
          ],
        },
      },
    ]);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
  ]);
  update(props);
  const surface = processor.getSurface(surfaceId);
  if (surface === undefined) {
    throw new Error("The surface was not created.");
  }
  render(<A2uiSurface surface={surface} />);
  return {
    onAnswer,
    send: (changes: Record<string, unknown>) => act(() => update(changes)),
    endStream: () => act(() => setStreaming(surface, false)),
  };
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
    openApproval({});

    expect(slots()).toEqual([
      "approval",
      "approval-result",
      "approval-title",
      "approval-description",
      "approval-actions",
      "approval-decline",
      "approval-approve",
    ]);
    expect(slot("approval-title")?.textContent).toBe("Deploy?");
    expect(slot("approval-description")?.textContent).toBe("It replaces the running version.");
    expect(slot("approval-approve")?.textContent).toBe("Approve");
    expect(slot("approval-decline")?.textContent).toBe("Decline");
    expect(slot("approval-result")?.textContent).toBe("");
  });

  it("have their names while the block streams, without a status or a tone", () => {
    openApproval({ title: { "@path": "/title" } });

    expect(slots()).toEqual([
      "approval",
      "approval-placeholder",
      "approval-placeholder-title",
      "approval-placeholder-description",
      "approval-placeholder-actions",
      "approval-placeholder-action",
      "approval-placeholder-action",
    ]);
    expect(attributes()).toEqual({
      cuiSlot: "approval",
      cuiState: "streaming",
    });
  });

  it("have their names when the block cannot be shown", () => {
    const { endStream } = openApproval({ title: { "@path": "/title" } });
    endStream();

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
    openApproval(props);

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
    const { onAnswer, send } = openApproval({});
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
    { status: "answered", mark: "✓", result: "Approved" },
    { status: "declined", mark: "✕", result: "Declined" },
    { status: "expired", mark: "–", result: "Expired" },
  ])("becomes $mark $result when the status is $status", async ({ status, mark, result }) => {
    const { send } = openApproval({});
    const record = slot("approval-result");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    send({ status });

    expect(screen.queryByRole("button")).toBeNull();
    expect(slots()).toEqual([
      "approval",
      "approval-result-mark",
      "approval-result",
      "approval-title",
      "approval-description",
    ]);
    expect(slot("approval-result")).toBe(record);
    expect(record?.textContent).toBe(result);
    expect(record?.getAttribute("aria-live")).toBe("polite");
    expect(slot("approval-result-mark")?.textContent).toBe(mark);
    expect(slot("approval-result-mark")?.getAttribute("aria-hidden")).toBe("true");

    send({ status: "pending" });

    expect(areDisabled()).toEqual([false, false]);
    expect(slot("approval-result-mark")).toBeNull();
  });
});
