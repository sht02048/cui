import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor, type ProcessableMessage } from "@a2ui/web_core";
import { connect } from "@cuikit/registry/connect";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createCatalog, setStreaming } from "./index.js";

const surfaceId = "chat";
const { catalog } = createCatalog([connect], {
  catalogId: "https://example.com/catalogs/chat/v1.json",
});

const updateComponents = (props: Record<string, unknown>): ProcessableMessage => ({
  version: "1.0",
  updateComponents: {
    surfaceId,
    components: [
      {
        id: "root",
        component: "Connect",
        service: "GitHub",
        reason: "To open a pull request in acme/web.",
        scopes: ["Read repositories", "Open and edit pull requests", "Read CI results"],
        status: "pending",
        ...props,
      },
    ],
  },
});

function openConnect(props: Record<string, unknown> = {}) {
  const onAction = vi.fn<ActionListener>();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog], onAction);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
    updateComponents(props),
  ]);
  const surface = processor.getSurface(surfaceId);
  if (surface === undefined) {
    throw new Error("The surface was not created.");
  }
  render(<A2uiSurface surface={surface} />);
  return {
    onAction,
    send: (changes: Record<string, unknown>) =>
      act(() => processor.processMessages([updateComponents(changes)])),
    sendData: (value: Record<string, unknown>) =>
      act(() =>
        processor.processMessages([
          { version: "1.0", updateDataModel: { surfaceId, path: "/", value } },
        ]),
      ),
    endStream: () => act(() => setStreaming(surface, false)),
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
    const { onAction } = openConnect();
    const button = screen.getByRole("button", { name: "Connect" });

    await userEvent.click(button);
    await userEvent.click(button);

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({ name: "connect", sourceComponentId: "root", surfaceId }),
    );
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
    const { onAction } = openConnect({ status: "failed", error: "You cancelled the sign-in" });

    expect(screen.getByText("You cancelled the sign-in")).toBeDefined();
    expect(screen.queryByText("To open a pull request in acme/web.")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({ name: "connect", sourceComponentId: "root", surfaceId }),
    );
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
    const { sendData } = openConnect({ reason: { "@path": "/reason" } });

    expect(screen.getByLabelText("Loading").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();

    sendData({ reason: "To read the issue." });

    expect(screen.getByText("To read the issue.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Connect" })).toBeDefined();
  });

  it("makes the block invalid when it never arrives", () => {
    const { endStream } = openConnect({ reason: { "@path": "/reason" } });
    endStream();

    expect(screen.getByText("This block can't be shown.")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
