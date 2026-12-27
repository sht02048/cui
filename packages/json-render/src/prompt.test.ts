import { agentRules, defineBlock } from "@cuikit/core";
import { approvalDefinition } from "@cuikit/registry/approval.schema";
import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createCatalog, customRules } from "./catalog.js";

const notice = defineBlock({
  name: "Notice",
  guide: {
    does: "Shows a notice.",
    useWhen: "The user needs to know something.",
    avoidWhen: "When the user must answer, use an approval instead.",
    emits: "nothing.",
  },
  props: z.object({ text: z.string() }),
  events: [],
  bindableProps: [],
  requiredForRender: ["text"],
  example: { text: "Saved" },
});

const findLine = (prompt: string, start: string) =>
  prompt.split("\n").find((line) => line.startsWith(start));

describe("the prompt for the approval", () => {
  const prompt = createCatalog([approvalDefinition]).prompt();
  const approvalLine = findLine(prompt, "- Approval: ");

  it("has the four fields of the guide in order", () => {
    expect(approvalLine).toContain(
      "Asks the user to approve or decline one action before the agent takes it. " +
        "When to use: The agent is about to take an action that needs the user's consent. " +
        "When not to use: For a question with more than two answers, use a choice question instead. " +
        "Emits `approve` or `decline`.",
    );
  });

  it.each([
    "`title`: The action that needs approval, as a short question.",
    "`description`: What happens if the user approves.",
    "`approveLabel`: Text of the approve button.",
    "`declineLabel`: Text of the decline button.",
    "`tone`: Use `danger` when the action deletes something or is hard to undo.",
    "`status`: Whether the user can still answer. Only `pending` accepts an answer.",
  ])("describes the prop %s", (description) => {
    expect(approvalLine).toContain(description);
  });

  it("shows the example of the block", () => {
    expect(approvalLine).toContain(
      'Example props: {"title":"Deploy to production?","description":"This replaces the running version.","approveLabel":"Deploy","declineLabel":"Not now","status":"pending"}',
    );
  });

  it("has no approval example with children", () => {
    const approvalsWithChildren = prompt
      .split("\n")
      .filter((line) => line.includes('"type":"Approval"') && line.includes('"children"'));

    expect(approvalsWithChildren).toEqual([]);
    expect(prompt).not.toContain('"title":"example"');
  });

  it("has the shared rules only when they are passed", () => {
    const withRules = createCatalog([approvalDefinition]).prompt({ customRules });

    expect(customRules).toEqual(agentRules);
    for (const rule of agentRules) {
      expect(withRules).toContain(rule);
      expect(prompt).not.toContain(rule);
    }
  });
});

describe("the prompt for several blocks", () => {
  const prompt = createCatalog([approvalDefinition, notice]).prompt();

  it("lists every block and shows none of them as a container", () => {
    expect(prompt).toContain("AVAILABLE COMPONENTS (2):");
    expect(findLine(prompt, "- Notice: ")).toContain('Example props: {"text":"Saved"}');
    expect(prompt).not.toMatch(/"type":"(Approval|Notice)"/);
  });

  it("leaves out the prop list when no prop has a description", () => {
    expect(findLine(prompt, "- Notice: ")).not.toContain("Props:");
  });
});

describe("the prompt for a block whose event carries a value", () => {
  const reply = defineBlock({
    ...notice,
    name: "Reply",
    guide: { ...notice.guide, emits: "`send` with the edited text." },
    events: ["send"],
    eventValues: { send: z.object({ text: z.string().describe("The edited text.") }) },
  });

  it("shows the shape of the value and who writes it", () => {
    const prompt = createCatalog([reply]).prompt();

    expect(findLine(prompt, "- Reply: ")).toContain(
      'Value of `send` as JSON Schema: {"type":"object","properties":{"text":{"type":"string","description":"The edited text."}}',
    );
    expect(findLine(prompt, "- cuiEvent: ")).toContain("Do not write `value` yourself.");
  });

  it("does not mention values when no event has one", () => {
    expect(findLine(createCatalog([notice]).prompt(), "- cuiEvent: ")).not.toContain("`value`");
  });
});

it("describes props that are wrapped, have a schema id, or have no JSON Schema type", () => {
  const event = defineBlock({
    ...notice,
    name: "Event",
    props: z.object({
      place: z.string().describe("Where it is.").nullable().optional(),
      seats: z.number().describe("How many people fit.").default(2),
      tone: z.enum(["info", "error"]).meta({ id: "EventTone", description: "How serious it is." }),
      start: z.coerce.date().describe("When it starts."),
    }),
    bindableProps: [],
    requiredForRender: ["tone", "start"],
    example: { tone: "info", start: "2030-01-01" },
  });

  expect(findLine(createCatalog([event]).prompt(), "- Event: ")).toContain(
    "Props: `place`: Where it is. `seats`: How many people fit. `tone`: How serious it is. `start`: When it starts.",
  );
});

it("gives an app's own catalog the example of the block", () => {
  const { data } = createCatalog([approvalDefinition]);
  const appCatalog = defineCatalog(schema, {
    components: {
      Card: { description: "A card", props: z.object({}), slots: ["default"] },
      ...data.components,
    },
    actions: data.actions,
  });

  expect(appCatalog.prompt()).toContain(
    '"type":"Approval","props":{"title":"Deploy to production?"',
  );
});
