import { describe, expect, it } from "vitest";
import { z } from "zod";

import { type BlockGuide, defineBlock } from "./index.js";

const guide: BlockGuide = {
  does: "Shows a notice.",
  useWhen: "The user needs to know something.",
  avoidWhen: "When the user must answer, use an approval instead.",
  emits: "nothing.",
};

const defineNotice = ({ guide: changes = {}, title = "Saved" }: NoticeChanges) =>
  defineBlock({
    name: "Notice",
    guide: { ...guide, ...changes },
    props: z.object({ title: z.string().min(1) }),
    events: [],
    bindableProps: [],
    requiredForRender: ["title"],
    example: { title },
  });

interface NoticeChanges {
  guide?: Partial<BlockGuide>;
  title?: string;
}

describe("defineBlock", () => {
  it("accepts a full guide and a valid example", () => {
    expect(defineNotice({}).guide).toEqual(guide);
  });

  it.each(["does", "useWhen", "avoidWhen", "emits"])("rejects a blank guide.%s", (field) => {
    expect(() => defineNotice({ guide: { [field]: "" } })).toThrow(`guide.${field}`);
    expect(() => defineNotice({ guide: { [field]: " \n" } })).toThrow(`guide.${field}`);
  });

  it("rejects an example that does not match the props", () => {
    expect(() => defineNotice({ title: "" })).toThrow("Invalid definition of Notice: `example`");
  });
});
