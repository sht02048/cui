import { agentRules, type BlockGuide, defineBlock, implementBlock } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createCatalog } from "./index.js";

const catalogId = "https://example.com/catalogs/chat/v1.json";

const guide: BlockGuide = {
  does: "Shows data.",
  useWhen: "The user asks for the data.",
  avoidWhen: "When there is no data, say so in text instead.",
  emits: "nothing.",
};

const poll = implementBlock(
  defineBlock({
    name: "Poll",
    guide,
    props: z.object({
      question: z.string(),
      votes: z.number().int().default(0),
      closed: z.boolean(),
      options: z.array(z.string()),
    }),
    events: [],
    bindableProps: ["question", "votes", "closed", "options"],
    requiredForRender: ["question", "closed", "options"],
    example: { question: "Lunch?", closed: false, options: ["Yes", "No"] },
  }),
  () => null,
);

describe("the catalog document for the agent", () => {
  it("describes the approval", () => {
    const { catalog } = createCatalog([approval], { catalogId });

    expect(catalog.toJson()).toMatchObject({
      protocolVersion: "1.0",
      catalogId,
      components: {
        Approval: {
          description:
            "Asks the user to approve or decline one action before the agent takes it. When to use: The agent is about to take an action that needs the user's consent. When not to use: For a question with more than two answers, use a choice question instead. Emits `approve` or `decline`.",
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

  it("has the shared rules and an example of each block in its instructions", () => {
    const { catalog } = createCatalog([approval, poll], { catalogId });
    const { instructions } = catalog.toJson();

    for (const rule of agentRules) {
      expect(instructions).toContain(`- ${rule}`);
    }
    expect(instructions).toContain('"component": "Approval"');
    expect(instructions).toContain('"title": "Deploy to production?"');
    expect(instructions).toContain('"component": "Poll"');
    expect(instructions).toContain('"question": "Lunch?"');
  });

  it("shows the shape of the value that an event carries", () => {
    const reply = implementBlock(
      defineBlock({
        name: "Reply",
        guide: { ...guide, emits: "`send` with the edited text." },
        props: z.object({ text: z.string() }),
        events: ["send"],
        eventValues: { send: z.object({ text: z.string().describe("The edited text.") }) },
        bindableProps: [],
        requiredForRender: ["text"],
        example: { text: "Thanks!" },
      }),
      () => null,
    );
    const document = createCatalog([approval, reply], { catalogId }).catalog.toJson();
    const { instructions } = document;
    const valueInDescription: unknown = expect.stringContaining("Value of `send` as JSON Schema");

    expect(instructions).toContain("`context.value`");
    expect(instructions).toMatch(/^- Reply `send`: .*"description":"The edited text\."/m);
    expect(instructions).not.toContain("- Approval `");
    expect(document).toMatchObject({
      components: {
        Reply: { description: valueInDescription },
      },
    });
    expect(createCatalog([approval], { catalogId }).catalog.instructions).not.toContain(
      "context.value",
    );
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
    const table = implementBlock(
      defineBlock({
        name: "Table",
        guide,
        props: z.object({ rows: z.array(z.object({ label: z.string() })) }),
        events: [],
        bindableProps: ["rows"],
        requiredForRender: ["rows"],
        example: { rows: [{ label: "Total" }] },
      }),
      () => null,
    );

    expect(() => createCatalog([table], { catalogId })).toThrow("Table.rows");
  });

  it("rejects props that need shared schema definitions", () => {
    const badge = implementBlock(
      defineBlock({
        name: "Badge",
        guide,
        props: z.object({ tone: z.enum(["info", "error"]).meta({ id: "Tone" }) }),
        events: [],
        bindableProps: [],
        requiredForRender: ["tone"],
        example: { tone: "info" },
      }),
      () => null,
    );

    expect(() => createCatalog([badge], { catalogId })).toThrow("Badge");
  });
});
