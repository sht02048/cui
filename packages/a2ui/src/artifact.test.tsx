import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor, type ProcessableMessage } from "@a2ui/web_core";
import { artifact } from "@cuikit/registry/artifact";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createCatalog, setStreaming } from "./index.js";

const surfaceId = "chat";

const pdf = { title: "Launch notes.pdf", format: "pdf", details: ["4 pages", "1.2 MB"] };
const sheet = { title: "Pipeline.xlsx", format: "xlsx" };

const updateComponents = (props: Record<string, unknown>): ProcessableMessage => ({
  version: "1.0",
  updateComponents: { surfaceId, components: [{ id: "root", component: "Artifact", ...props }] },
});

function openArtifact(props: Record<string, unknown>, streaming = false) {
  const { catalog, connect } = createCatalog([artifact], {
    catalogId: "https://example.com/catalogs/chat/v1.json",
    onError: () => {},
  });
  const onAction = vi.fn<ActionListener>();
  const processor = new MessageProcessor<ReactCatalogComponent>([catalog], onAction);
  connect(processor);
  processor.processMessagesWithErrors([
    { version: "1.0", createSurface: { surfaceId, catalogId: catalog.id } },
    updateComponents(props),
  ]);
  const surface = processor.getSurface(surfaceId);
  if (surface === undefined) {
    throw new Error("The surface was not created.");
  }
  setStreaming(surface, streaming);
  render(<A2uiSurface surface={surface} />);
  return {
    readEvents: () =>
      onAction.mock.calls.map(([{ name, context }]) => ({ event: name, ...context })),
    send: (next: Record<string, unknown>) =>
      act(() => void processor.processMessagesWithErrors([updateComponents(next)])),
    endStream: () => act(() => setStreaming(surface, false)),
  };
}

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-cui-slot="${name}"]`);
const readTexts = (name: string) =>
  [...document.querySelectorAll(`[data-cui-slot="${name}"]`)].map(({ textContent }) => textContent);
const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

afterEach(cleanup);

describe("a file", () => {
  it("shows its format on the tile and in the facts, and can be downloaded", async () => {
    const { readEvents } = openArtifact({ items: [pdf] });

    expect(readTexts("artifact-extension")).toEqual(["PDF"]);
    expect(screen.getByText("Launch notes.pdf")).toBeDefined();
    expect(screen.getByText("PDF · 4 pages · 1.2 MB")).toBeDefined();

    await click("Download Launch notes.pdf");

    expect(readEvents()).toStrictEqual([{ event: "download", value: { index: 0 } }]);
  });

  it("opens each time the user presses the card", async () => {
    const { readEvents } = openArtifact({ items: [pdf] });

    await click("Launch notes.pdf");
    await userEvent.click(screen.getByText("PDF · 4 pages · 1.2 MB"));

    const open = { event: "open", value: { index: 0 } };
    expect(readEvents()).toStrictEqual([open, open]);
  });

  it.each([
    { format: "docx", tile: "DOCX", facts: "Word document" },
    { format: "xlsx", tile: "XLSX", facts: "Spreadsheet" },
    { format: "csv", tile: "CSV", facts: "CSV" },
    { format: "pptx", tile: "PPTX", facts: "Slides" },
    { format: "md", tile: "MD", facts: "Markdown" },
    { format: "image", tile: "IMG", facts: "Image" },
    { format: "video", tile: "VIDEO", facts: "Video" },
    { format: "archive", tile: "ZIP", facts: "Archive" },
    { format: "file", tile: "FILE", facts: "File" },
    { format: "image", extension: "png", tile: "PNG", facts: "Image" },
    { format: "video", extension: ".mp4", tile: "MP4", facts: "Video" },
    { format: "archive", extension: "tar", tile: "TAR", facts: "Archive" },
    { format: "file", extension: "key", tile: "KEY", facts: "File" },
    { format: "file", extension: " ", tile: "FILE", facts: "File" },
    { format: "xlsx", extension: "xls", tile: "XLSX", facts: "Spreadsheet" },
  ])("of $format with the extension $extension has the tile $tile", ({ tile, facts, ...item }) => {
    openArtifact({ items: [{ title: "Result", ...item }] });

    expect(readTexts("artifact-extension")).toEqual([tile]);
    expect(readTexts("artifact-facts")).toEqual([facts]);
    expect(screen.getByRole("button", { name: "Download Result" })).toBeDefined();
  });
});

describe.each([
  { format: "page", tile: "WEB", facts: "Web page · example.com/launch" },
  { format: "pr", tile: "PR", facts: "Pull request · example.com/launch" },
])("an item of the format $format", ({ format, tile, facts }) => {
  it("opens and has no download button", async () => {
    const { readEvents } = openArtifact({
      items: [{ title: "Launch", format, details: ["example.com/launch"] }],
    });

    expect(readTexts("artifact-extension")).toEqual([tile]);
    expect(readTexts("artifact-facts")).toEqual([facts]);
    expect(screen.getAllByRole("button")).toEqual([screen.getByRole("button", { name: "Launch" })]);

    await click("Launch");

    expect(readEvents()).toStrictEqual([{ event: "open", value: { index: 0 } }]);
  });
});

describe("a preview", () => {
  const previewUrl = "https://example.com/hero-small.png";
  const image = { title: "hero.png", format: "image", extension: "png", previewUrl };

  it("takes the place of the tile of an image", () => {
    openArtifact({ items: [image] });

    expect(slot("artifact-thumbnail")?.getAttribute("src")).toBe(previewUrl);
    expect(slot("artifact-tile")).toBeNull();
  });

  it("gives way to the tile when it does not load, until another one arrives", () => {
    const { send } = openArtifact({ items: [image] });

    fireEvent.error(slot("artifact-thumbnail") ?? document.body);
    expect(readTexts("artifact-extension")).toEqual(["PNG"]);

    send({ items: [{ ...image, previewUrl: "https://example.com/hero-2.png" }] });
    expect(slot("artifact-tile")).toBeNull();
  });

  it("is ignored for other formats", () => {
    openArtifact({ items: [{ ...pdf, previewUrl }] });

    expect(slot("artifact-thumbnail")).toBeNull();
    expect(readTexts("artifact-extension")).toEqual(["PDF"]);
  });
});

describe("several items", () => {
  it("are counted, and downloaded together or one by one", async () => {
    const { readEvents } = openArtifact({
      items: [pdf, sheet, { title: "a.zip", format: "archive" }],
    });

    expect(screen.getByRole("region", { name: "3 files" })).toBeDefined();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);

    await click("Download all");
    await click("Download Pipeline.xlsx");
    await click("Pipeline.xlsx");

    expect(readEvents()).toStrictEqual([
      { event: "downloadAll" },
      { event: "download", value: { index: 1 } },
      { event: "open", value: { index: 1 } },
    ]);
  });

  it("have no button for all of them when only one can be downloaded", () => {
    openArtifact({ items: [pdf, { title: "Launch page", format: "page" }] });

    expect(screen.getByText("2 files")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Download all" })).toBeNull();
  });
});

describe("a superseded artifact", () => {
  it("points to the new version from a region that was already on the page", async () => {
    const { readEvents, send } = openArtifact({ items: [pdf] });
    const note = slot("artifact-note");
    expect(note?.getAttribute("aria-live")).toBe("polite");
    expect(note?.textContent).toBe("");

    send({ items: [pdf], superseded: true });

    expect(screen.getByText("Updated below")).toBe(note);
    expect(slot("artifact")?.dataset["cuiSuperseded"]).toBe("true");

    await click("Launch notes.pdf");
    expect(readEvents()).toHaveLength(1);
  });
});

describe("an artifact in the making", () => {
  it("names what is being made and has no buttons until it is ready", () => {
    const { send } = openArtifact({ items: [pdf, sheet], status: "making" });

    expect(screen.getByRole("region", { name: "Making…" })).toBeDefined();
    expect(screen.getByText("Launch notes.pdf · Pipeline.xlsx")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
    expect(slot("artifact-card")?.getAttribute("aria-busy")).toBe("true");

    send({ items: [pdf, sheet], status: "ready" });

    expect(screen.queryByText("Making…")).toBeNull();
    expect(screen.getByRole("button", { name: "Download all" })).toBeDefined();
  });
});

describe("missing items", () => {
  it("show a placeholder until they arrive", () => {
    const { send } = openArtifact({}, true);

    expect(screen.getByLabelText("Loading").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();

    send({ items: [pdf] });

    expect(screen.getByRole("button", { name: "Launch notes.pdf" })).toBeDefined();
  });

  it.each([
    { problem: "no items", props: {} },
    { problem: "an empty list", props: { items: [] } },
    { problem: "an unknown format", props: { items: [{ title: "Notes", format: "exe" }] } },
  ])("make the block invalid when the agent ends with $problem", ({ props }) => {
    const { endStream } = openArtifact(props, true);
    expect(slot("artifact")?.dataset["cuiState"]).toBe("streaming");

    endStream();

    expect(screen.getByText("This block can't be shown.")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
