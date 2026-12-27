import { artifact } from "@cuikit/registry/artifact";
import type { Spec } from "@json-render/core";
import { JSONUIProvider, Renderer } from "@json-render/react";
import { cleanup, render, screen } from "@testing-library/react";

import { afterEach, describe, expect, it } from "vitest";

import { createRegistry } from "./index.js";

const pdf = { title: "Launch notes.pdf", format: "pdf", details: ["4 pages", "1.2 MB"] };

const bind = (event: string) => ({ action: "cuiEvent", params: { event, componentId: "result" } });

const artifactSpec = (props: Record<string, unknown>): Spec => ({
  root: "result",
  elements: {
    result: {
      type: "Artifact",
      props,
      on: {
        open: bind("open"),
        download: bind("download"),
        downloadAll: bind("downloadAll"),
      },
    },
  },
});

function openArtifact(props: Record<string, unknown>, streaming = false) {
  const { registry, handlers } = createRegistry([artifact], {
    onEvent: () => {},
    onError: () => {},
  });
  const view = (next: Record<string, unknown>, loading: boolean) => (
    <JSONUIProvider registry={registry} handlers={handlers}>
      <Renderer spec={artifactSpec(next)} registry={registry} loading={loading} />
    </JSONUIProvider>
  );
  const { rerender } = render(view(props, streaming));
  return {
    endStream: () => rerender(view(props, false)),
  };
}

const slots = () =>
  [...document.querySelectorAll<HTMLElement>("[data-cui-slot]")].map(
    ({ dataset }) => dataset["cuiSlot"],
  );
const attributes = () =>
  Object.fromEntries(
    Object.entries(
      document.querySelector<HTMLElement>('[data-cui-slot="artifact"]')?.dataset ?? {},
    ),
  );

const tile = ["artifact-tile", "artifact-fold", "artifact-glyph", "artifact-extension"];
const text = ["artifact-text", "artifact-title", "artifact-facts"];
const file = [
  "artifact-item",
  "artifact-open",
  ...tile,
  ...text,
  "artifact-download",
  "artifact-download-icon",
];

afterEach(cleanup);

describe("the parts of an artifact", () => {
  it("have their names in a card with one file", () => {
    openArtifact({ items: [pdf] });

    expect(slots()).toEqual(["artifact", "artifact-card", ...file, "artifact-note"]);
    expect(attributes()).toEqual({
      cuiSlot: "artifact",
      cuiState: "ready",
      cuiStatus: "ready",
      cuiSuperseded: "false",
    });
    expect(
      document.querySelector<HTMLElement>('[data-cui-slot="artifact-tile"]')?.dataset["cuiFormat"],
    ).toBe("pdf");
    expect(screen.getByRole("region", { name: "Launch notes.pdf" })).toBeDefined();
  });

  it("have their names in a list, a thumbnail, and an item that only opens", () => {
    const image = { title: "hero.png", format: "image", previewUrl: "https://example.com/a.png" };
    openArtifact({ items: [pdf, image, { title: "Launch page", format: "page" }] });

    expect(slots()).toEqual([
      "artifact",
      "artifact-card",
      "artifact-header",
      "artifact-download-all",
      "artifact-list",
      "artifact-list-item",
      ...file,
      "artifact-list-item",
      ...file.flatMap((name) =>
        name === "artifact-tile" ? ["artifact-thumbnail"] : tile.includes(name) ? [] : [name],
      ),
      "artifact-list-item",
      "artifact-item",
      "artifact-open",
      ...tile,
      ...text,
      "artifact-open-mark",
      "artifact-note",
    ]);
  });

  it("have their names while the agent makes the item", () => {
    openArtifact({ items: [pdf], status: "making" });

    expect(slots()).toEqual([
      "artifact",
      "artifact-card",
      "artifact-making",
      "artifact-tile",
      "artifact-fold",
      "artifact-extension",
      ...text,
      "artifact-note",
    ]);
  });

  it("have their names while the block streams, then when it cannot be shown", () => {
    const { endStream } = openArtifact({}, true);
    expect(slots()).toEqual([
      "artifact",
      "artifact-card",
      "artifact-placeholder",
      "artifact-placeholder-tile",
      "artifact-text",
      "artifact-placeholder-title",
      "artifact-placeholder-facts",
    ]);
    expect(attributes()).toEqual({ cuiSlot: "artifact", cuiState: "streaming" });

    endStream();

    expect(slots()).toEqual(["artifact", "artifact-card", "artifact-invalid"]);
    expect(attributes()).toEqual({ cuiSlot: "artifact", cuiState: "invalid" });
  });
});
