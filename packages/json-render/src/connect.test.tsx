import { connect } from "@cuikit/registry/connect";
import type { Spec } from "@json-render/core";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

afterEach(cleanup);

describe("a pending connection", () => {
  it("shows the service, the reason, and the button", () => {
    openConnect();

    expect(screen.getByRole("heading").textContent).toBe("Connect GitHub");
    expect(screen.getByText("To open a pull request in acme/web.")).toBeDefined();
    expect(screen.getAllByRole("button").map(({ textContent }) => textContent)).toEqual([
      "Connect",
    ]);
  });

  it("sends connect once and locks the button", async () => {
    const { onEvent } = openConnect();
    const button = screen.getByRole("button", { name: "Connect" });

    await userEvent.click(button);
    await userEvent.click(button);

    expect(onEvent.mock.calls).toEqual([[{ event: "connect", componentId: "github" }]]);
    expect(button.matches(":disabled")).toBe(true);
  });
});

describe("the permissions", () => {
  it("unfold under their summary", async () => {
    openConnect();
    const summary = screen.getByText("3 permissions · You sign in on GitHub");
    const details = summary.closest("details");
    expect(details?.open).toBe(false);

    await userEvent.click(summary);

    expect(details?.open).toBe(true);
    expect(screen.getAllByRole("listitem").map(({ textContent }) => textContent)).toEqual([
      "Read repositories",
      "Open and edit pull requests",
      "Read CI results",
    ]);
  });

  it("are counted in the singular when there is one", () => {
    openConnect({ scopes: ["Read repositories"] });

    expect(screen.getByText("1 permission · You sign in on GitHub")).toBeDefined();
  });

  it("leave only the note about the sign-in when there are none", () => {
    openConnect({ scopes: [] });

    expect(screen.getByText("You sign in on GitHub").closest("details")).toBeNull();
  });
});

describe("a connection in progress", () => {
  it("has a locked button named Connecting", () => {
    openConnect({ status: "connecting" });

    expect(screen.getByRole("button", { name: "Connecting" }).matches(":disabled")).toBe(true);
    expect(screen.getByRole("heading").textContent).toBe("Connect GitHub");
  });
});

describe("a failed connection", () => {
  it("shows the error in place of the reason and sends connect again", async () => {
    const { onEvent } = openConnect({ status: "failed", error: "You cancelled the sign-in" });

    expect(screen.getByText("You cancelled the sign-in")).toBeDefined();
    expect(screen.queryByText("To open a pull request in acme/web.")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onEvent.mock.calls).toEqual([[{ event: "connect", componentId: "github" }]]);
  });

  it.each([{}, { error: "" }])("has a default error for %o", (props) => {
    openConnect({ status: "failed", ...props });

    expect(screen.getByText("Sign-in didn't finish")).toBeDefined();
  });
});

describe("a finished connection", () => {
  it.each([
    { account: "acme", title: "GitHub · acme" },
    { account: undefined, title: "GitHub" },
    { account: "", title: "GitHub" },
  ])("is a record of $title without a button", ({ account, title }) => {
    openConnect({ status: "connected", ...(account === undefined ? {} : { account }) });

    expect(screen.getByText("Connected")).toBeDefined();
    expect(screen.getByRole("heading").textContent).toBe(title);
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector("details")).toBeNull();
    expect(screen.queryByText("To open a pull request in acme/web.")).toBeNull();
  });
});

describe("the icon", () => {
  it("is the first letter of the service without an address", () => {
    openConnect({ service: "notion" });

    expect(slot("connect-icon")?.textContent).toBe("N");
    expect(document.querySelector("img")).toBeNull();
  });

  it("is a decorative picture with an address", () => {
    openConnect({ iconUrl: "https://example.com/github.svg" });
    const image = document.querySelector("img");

    expect(image?.getAttribute("src")).toBe("https://example.com/github.svg");
    expect(image?.getAttribute("alt")).toBe("");
    expect(slot("connect-icon")?.textContent).toBe("");
  });

  it("falls back to the first letter until a picture that loads arrives", () => {
    const { send } = openConnect({ iconUrl: "https://example.com/missing.svg" });
    fireEvent.error(document.querySelector("img") ?? document.body);

    expect(document.querySelector("img")).toBeNull();
    expect(slot("connect-icon")?.textContent).toBe("G");

    send({ iconUrl: "https://example.com/github.svg" });

    expect(document.querySelector("img")?.getAttribute("src")).toBe(
      "https://example.com/github.svg",
    );
  });
});

describe("a missing reason", () => {
  it("shows a placeholder without a button until it arrives", () => {
    const { send } = openConnect({ reason: undefined }, true);

    expect(screen.getByLabelText("Loading").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();

    send({ reason: "To read the issue." }, true);

    expect(screen.getByText("To read the issue.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Connect" })).toBeDefined();
  });

  it("makes the block invalid when it never arrives", () => {
    openConnect({ reason: undefined });

    expect(screen.getByText("This block can't be shown.")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
