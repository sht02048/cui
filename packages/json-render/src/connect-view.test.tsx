import { connect } from "@cuikit/registry/connect";
import type { Spec } from "@json-render/core";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { type ComponentEvent, createRegistry } from "./index.js";

const connectSpec = (props: Record<string, unknown>): Spec => ({
  root: "github",
  elements: {
    github: {
      type: "Connect",
      props: {
        service: "GitHub",
        reason: "To open a pull request in acme/web.",
        scopes: ["Read repositories", "Open and edit pull requests", "Read CI results"],
        status: "pending",
        ...props,
      },
      on: {
        connect: { action: "cuiEvent", params: { event: "connect", componentId: "github" } },
      },
    },
  },
});

function openConnect(props: Record<string, unknown> = {}, loading = false) {
  const onEvent = vi.fn<(event: ComponentEvent) => void>();
  const { registry, handlers } = createRegistry([connect], { onEvent });
  const view = (changes: Record<string, unknown>, isLoading: boolean) => (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={connectSpec(changes)} registry={registry} loading={isLoading} />
    </JSONUIProvider>
  );
  const { rerender } = render(view(props, loading));
  return {
    onEvent,
    send: (changes: Record<string, unknown>, isLoading = false) =>
      rerender(view(changes, isLoading)),
  };
}

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-cui-slot="${name}"]`);
const slots = () =>
  [...document.querySelectorAll<HTMLElement>("[data-cui-slot]")].map(
    ({ dataset }) => dataset["cuiSlot"],
  );
const attributes = () => Object.fromEntries(Object.entries(slot("connect")?.dataset ?? {}));

const isLocked = () => screen.getByRole("button").matches(":disabled");

afterEach(cleanup);

describe("the parts of a connection", () => {
  it.each([
    { status: "pending", button: ["connect-button"] },
    { status: "connecting", button: ["connect-button", "connect-spinner"] },
    { status: "failed", button: ["connect-button"] },
  ])("have their names while the status is $status", ({ status, button }) => {
    openConnect({ status });

    expect(slots()).toEqual([
      "connect",
      "connect-card",
      "connect-icon",
      "connect-result",
      "connect-title",
      "connect-reason",
      ...button,
      "connect-permissions",
      "connect-permissions-summary",
      "connect-permissions-mark",
      "connect-permissions-list",
    ]);
    expect(attributes()).toEqual({ cuiSlot: "connect", cuiState: "ready", cuiStatus: status });
    expect(slot("connect")).toBe(screen.getByRole("region", { name: "Connect GitHub" }));
  });

  it("have their names in the record", () => {
    openConnect({ status: "connected", account: "acme" });

    expect(slots()).toEqual([
      "connect",
      "connect-card",
      "connect-result-mark",
      "connect-result",
      "connect-title",
    ]);
    expect(slot("connect-result-mark")?.textContent).toBe("✓");
    expect(slot("connect-result-mark")?.getAttribute("aria-hidden")).toBe("true");
    expect(slot("connect")).toBe(screen.getByRole("region", { name: "GitHub · acme" }));
  });

  it("have their names while the block streams, without a status", () => {
    openConnect({ reason: undefined }, true);

    expect(slots()).toEqual([
      "connect",
      "connect-card",
      "connect-placeholder-icon",
      "connect-placeholder-title",
      "connect-placeholder-reason",
    ]);
    expect(attributes()).toEqual({ cuiSlot: "connect", cuiState: "streaming" });
  });

  it("have their names when the block cannot be shown", () => {
    openConnect({ reason: undefined });

    expect(slots()).toEqual(["connect", "connect-card", "connect-invalid"]);
    expect(attributes()).toEqual({ cuiSlot: "connect", cuiState: "invalid" });
  });
});

describe("the lock after a click", () => {
  it("stays while the status is the same", async () => {
    const { send } = openConnect();
    await userEvent.click(screen.getByRole("button"));

    send({ reason: "Still waiting." });

    expect(screen.getByText("Still waiting.")).toBeDefined();
    expect(isLocked()).toBe(true);
  });

  it.each([
    { from: "pending", to: "failed" },
    { from: "failed", to: "pending" },
  ])("ends when the status goes from $from to $to", async ({ from, to }) => {
    const { onEvent, send } = openConnect({ status: from });
    await userEvent.click(screen.getByRole("button"));
    expect(isLocked()).toBe(true);

    send({ status: to });
    expect(isLocked()).toBe(false);

    send({ status: from });
    expect(isLocked()).toBe(false);

    await userEvent.click(screen.getByRole("button"));
    expect(onEvent).toHaveBeenCalledTimes(2);
  });
});

describe("a screen reader", () => {
  it("hears each new status from regions that stay on the page", () => {
    const { send } = openConnect();
    const result = slot("connect-result");
    const reason = slot("connect-reason");
    expect(result?.getAttribute("aria-live")).toBe("polite");
    expect(reason?.getAttribute("aria-live")).toBe("polite");
    expect(result?.textContent).toBe("");

    send({ status: "connecting" });
    expect(result?.textContent).toBe("Connecting");

    send({ status: "failed", error: "You cancelled the sign-in" });
    expect(result?.textContent).toBe("");
    expect(slot("connect-reason")).toBe(reason);
    expect(reason?.textContent).toBe("You cancelled the sign-in");

    send({ status: "connected" });
    expect(slot("connect-result")).toBe(result);
    expect(result?.textContent).toBe("Connected");
  });
});
