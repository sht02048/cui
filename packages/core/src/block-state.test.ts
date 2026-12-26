import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { type BlockError, createErrorReporter, defineBlock, readBlock } from "./index.js";

const notice = defineBlock({
  name: "Notice",
  guide: {
    does: "Shows a notice.",
    useWhen: "The user needs to know something.",
    avoidWhen: "When the user must answer, use an approval instead.",
    emits: "nothing.",
  },
  props: z.object({
    title: z.string(),
    detail: z.string().optional(),
    tone: z.enum(["info", "error"]).default("info"),
    links: z.array(z.object({ "a/b": z.string() })).default([]),
  }),
  events: [],
  bindableProps: [],
  requiredForRender: ["title", "detail", "tone"],
  example: { title: "Saved", detail: "All changes are stored." },
});

const complete = { title: "Saved", detail: "All changes are stored." };

describe("readBlock", () => {
  it.each([true, false])("is ready once the values are complete (streaming: %s)", (streaming) => {
    expect(readBlock(notice, complete, { streaming })).toEqual({
      state: "ready",
      props: { ...complete, tone: "info", links: [] },
    });
  });

  it.each([
    { problem: "no title", values: { detail: "x" }, paths: ["/title"] },
    {
      problem: "no optional prop that rendering needs",
      values: { title: "x" },
      paths: ["/detail"],
    },
    { problem: "a wrong value", values: { ...complete, tone: "huge" }, paths: ["/tone"] },
    { problem: "no values", values: {}, paths: ["/title", "/detail"] },
    {
      problem: "a wrong nested value",
      values: { ...complete, links: [{}] },
      paths: ["/links/0/a~1b"],
    },
  ])("is streaming, then invalid, with $problem", ({ values, paths }) => {
    expect(readBlock(notice, values, { streaming: true }).state).toBe("streaming");

    const reading = readBlock(notice, values, { streaming: false });

    expect(reading.state === "invalid" && reading.issues.map(({ path }) => path)).toEqual(paths);
  });
});

describe("createErrorReporter", () => {
  const error: BlockError = {
    block: "Notice",
    id: "a",
    issues: [{ path: "/title", message: "x" }],
  };

  it("reports an error once for each owner, block, and place", () => {
    const onError = vi.fn<(error: BlockError) => void>();
    const report = createErrorReporter(onError);
    const owner = {};

    expect([
      report(owner, error),
      report(owner, { ...error }),
      report(owner, error, "/items/1"),
      report(owner, { ...error, id: "b" }),
      report(owner, { ...error, issues: [] }),
      report({}, error),
    ]).toEqual([true, false, true, true, true, true]);
    expect(onError).toHaveBeenCalledTimes(5);
  });

  it("logs a listener that throws instead of passing the exception on", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const report = createErrorReporter(() => {
      throw new Error("The host broke");
    });

    expect(report({}, error)).toBe(true);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
