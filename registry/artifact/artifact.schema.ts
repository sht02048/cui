import { defineBlock } from "@cuikit/core";
import { z } from "zod";

const indexSchema = z.object({
  index: z.int().min(0).describe("Position of the item in `items`, starting at 0."),
});

export const artifactDefinition = defineBlock({
  name: "Artifact",
  guide: {
    does: "Hands over what the agent made, such as a document, an image, a web page, or a pull request, and shows the format of each item.",
    useWhen:
      "You made a file, a page, or a pull request for the user, or you are still making it and the user has to wait.",
    avoidWhen: "When the answer is short enough to read in the chat, write it as text instead.",
    emits:
      "`open` or `download` with the position of the item, or `downloadAll` for every file in the block. The host opens and downloads the items.",
  },
  props: z.object({
    items: z
      .array(
        z.object({
          title: z.string().describe("File name, or the title of the page or the pull request."),
          format: z
            .enum([
              "pdf",
              "docx",
              "xlsx",
              "csv",
              "pptx",
              "md",
              "image",
              "video",
              "archive",
              "page",
              "pr",
              "file",
            ])
            .describe(
              "`page` is a web page and `pr` is a pull request. Use `file` with `extension` for a file that fits no other format.",
            ),
          extension: z
            .string()
            .optional()
            .describe(
              "File extension without the dot, such as `png`. Only for `image`, `video`, `archive`, and `file`.",
            ),
          details: z
            .array(z.string())
            .optional()
            .describe(
              "Short facts to show after the name of the format, such as `4 pages` and `1.2 MB`.",
            ),
          url: z.string().optional().describe("Address where the host finds the item."),
          previewUrl: z
            .string()
            .optional()
            .describe(
              "Address of a small picture of an `image`. Leave it out if you were not given one.",
            ),
        }),
      )
      .min(1)
      .describe("What you made. Put items that belong together in one block."),
    status: z
      .enum(["making", "ready"])
      .default("ready")
      .describe("Send `making` while you work on the items, then the block again with `ready`."),
    superseded: z
      .boolean()
      .optional()
      .describe("Set it to `true` on the old block when you send a new version further down."),
  }),
  events: ["open", "download", "downloadAll"],
  eventValues: { open: indexSchema, download: indexSchema },
  bindableProps: [],
  requiredForRender: ["items"],
  example: {
    items: [
      {
        title: "Launch notes.pdf",
        format: "pdf",
        details: ["4 pages", "1.2 MB"],
        url: "https://example.com/files/launch-notes.pdf",
      },
    ],
    status: "ready",
  },
});
