import { approval, defineComponent } from "@cuikit/core";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createCatalog } from "./index.js";

const catalogId = "https://example.com/catalogs/chat/v1.json";

const poll = defineComponent({
  name: "Poll",
  description: "A poll",
  props: z.object({
    question: z.string(),
    votes: z.number().int().default(0),
    closed: z.boolean(),
    options: z.array(z.string()),
  }),
  events: [],
  bindableProps: ["question", "votes", "closed", "options"],
  Component: () => null,
});

describe("the catalog document for the agent", () => {
  it("describes the approval", () => {
    const { catalog } = createCatalog([approval], { catalogId });

    expect(catalog.toJson()).toMatchObject({
      protocolVersion: "1.0",
      catalogId,
      components: {
        Approval: {
          description: approval.description,
          properties: {
            component: { const: "Approval" },
            title: {
              $ref: "common_types.json#/$defs/DynamicString",
              description: "The action that needs approval, as a short question.",
            },
            description: { $ref: "common_types.json#/$defs/DynamicString" },
            approveLabel: { type: "string", default: "Approve" },
            declineLabel: { type: "string", default: "Decline" },
            status: { type: "string", enum: ["pending", "answered", "declined", "expired"] },
          },
          required: ["component", "title", "status"],
        },
      },
    });
  });

  it("maps every bindable type to its dynamic type", () => {
    const { catalog } = createCatalog([poll], { catalogId });
    const dynamic = (type: string) => ({ $ref: `common_types.json#/$defs/${type}` });

    expect(catalog.toJson()).toMatchObject({
      components: {
        Poll: {
          properties: {
            question: dynamic("DynamicString"),
            votes: { ...dynamic("DynamicNumber"), default: 0 },
            closed: dynamic("DynamicBoolean"),
            options: dynamic("DynamicStringList"),
          },
          required: ["component", "question", "closed", "options"],
        },
      },
    });
  });

  it("rejects a bindable prop that has no dynamic type", () => {
    const table = defineComponent({
      name: "Table",
      description: "A table",
      props: z.object({ rows: z.array(z.object({ label: z.string() })) }),
      events: [],
      bindableProps: ["rows"],
      Component: () => null,
    });

    expect(() => createCatalog([table], { catalogId })).toThrow("Table.rows");
  });

  it("rejects props that need shared schema definitions", () => {
    const badge = defineComponent({
      name: "Badge",
      description: "A badge",
      props: z.object({ tone: z.enum(["info", "error"]).meta({ id: "Tone" }) }),
      events: [],
      bindableProps: [],
      Component: () => null,
    });

    expect(() => createCatalog([badge], { catalogId })).toThrow("Badge");
  });
});
