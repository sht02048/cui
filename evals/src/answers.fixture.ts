type Props = Readonly<Record<string, unknown>>;

interface Answer {
  text: string;
  showBlock(this: void, name: string, props: Props): string;
  unreadable: string;
}

const a2ui = (json: string) => `Here it is.\n<a2ui-json>\n${json}\n</a2ui-json>`;
const jsonRender = (lines: string) => `Here it is.\n\`\`\`spec\n${lines}\n\`\`\``;

const text = "Hello! How can I help?";

export const answers: Record<"a2ui" | "json-render", Answer> = {
  a2ui: {
    text,
    showBlock: (component, props) =>
      a2ui(
        JSON.stringify([
          {
            version: "1.0",
            createSurface: {
              surfaceId: "chat",
              catalogId: "https://example.com/catalogs/chat/v1.json",
            },
          },
          {
            version: "1.0",
            updateComponents: {
              surfaceId: "chat",
              components: [{ id: "root", component, ...props }],
            },
          },
        ]),
      ),
    unreadable: a2ui("[{"),
  },
  "json-render": {
    text,
    showBlock: (type, props) =>
      jsonRender(
        [
          { op: "add", path: "/root", value: "main" },
          { op: "add", path: "/elements/main", value: { type, props, children: [] } },
        ]
          .map((patch) => JSON.stringify(patch))
          .join("\n"),
      ),
    unreadable: jsonRender("{"),
  },
};
