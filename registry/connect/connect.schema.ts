import { defineBlock } from "@cuikit/core";
import { z } from "zod";

export const connectDefinition = defineBlock({
  name: "Connect",
  guide: {
    does: "Asks the user to connect one of their app accounts, such as GitHub or Slack, so that the agent can work with it.",
    useWhen: "The task needs an app account that the user has not connected yet.",
    avoidWhen:
      "When the app is already connected and a single action needs the user's consent, use an approval instead.",
    emits: "`connect`. The host then opens the sign-in and sends the new `status`.",
  },
  props: z.object({
    service: z.string().describe("Name of the app to connect, such as `GitHub`."),
    iconUrl: z
      .string()
      .optional()
      .describe(
        "Address of the app's icon. Leave it out if you were not given one; the block then shows the first letter of `service`.",
      ),
    account: z
      .string()
      .optional()
      .describe("The connected account, such as a user or workspace name."),
    reason: z.string().describe("Why the agent needs the account, in one short line."),
    scopes: z
      .array(z.string())
      .describe("What the agent will be able to do, one short phrase for each permission."),
    status: z
      .enum(["pending", "connecting", "failed", "connected"])
      .describe(
        "Start with `pending`. After every `connect`, send `connecting` while the sign-in is open, then `connected` or `failed`.",
      ),
    error: z
      .string()
      .optional()
      .describe("Why the sign-in failed, in one short line. Shown only when `status` is `failed`."),
  }),
  events: ["connect"],
  bindableProps: ["service", "account", "reason", "error"],
  requiredForRender: ["service", "reason", "scopes", "status"],
  example: {
    service: "GitHub",
    reason: "To open a pull request in acme/web.",
    scopes: ["Read repositories", "Open and edit pull requests", "Read CI results"],
    status: "pending",
  },
});
