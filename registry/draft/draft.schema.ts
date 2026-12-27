import { answerStatusSchema, defineBlock } from "@cuikit/core";
import { z } from "zod";

export const draftDefinition = defineBlock({
  name: "Draft",
  guide: {
    does: "Shows an email or a chat message that the agent wrote, and lets the user edit it in place before it goes out.",
    useWhen: "You wrote an email or a message that will be sent on the user's behalf.",
    avoidWhen:
      "When the action is something other than sending text, such as a deploy or a refund, use an approval instead.",
    emits:
      "`send` with the final text and whether the user edited it, or `dismiss`. Nothing is sent before `send`; then send the text from its value, not your draft.",
  },
  props: z.object({
    kind: z.enum(["email", "message"]).describe("`message` is a post in a chat app such as Slack."),
    title: z.string().describe("Whether to send the draft, as a short question."),
    to: z.string().describe("Address of the recipient, or the channel when `kind` is `message`."),
    subject: z
      .string()
      .optional()
      .describe("Subject line. Only for an `email`. Send it no later than `body`."),
    body: z.string().describe("The whole text as plain text, with line breaks."),
    sendLabel: z.string().default("Send").describe("Text of the send button, such as `Post`."),
    status: answerStatusSchema,
    edited: z
      .boolean()
      .optional()
      .describe(
        "Whether the user changed the draft before sending it. Copy it from the value of `send` when `status` is `answered`.",
      ),
  }),
  events: ["send", "dismiss"],
  eventValues: {
    send: z.object({
      to: z.string(),
      subject: z.string().optional().describe("Only for an `email`."),
      body: z.string(),
      edited: z.boolean().describe("Whether the text differs from your draft."),
    }),
  },
  bindableProps: ["title", "to", "subject", "body"],
  requiredForRender: ["kind", "title", "to", "body", "status"],
  example: {
    kind: "email",
    title: "Send this reply to Tomas?",
    to: "tomas@example.com",
    subject: "Re: Launch notes",
    body: "Hi Tomas,\n\nThe launch notes are ready. We launch on January 12.\n\nSam",
    status: "pending",
  },
});
