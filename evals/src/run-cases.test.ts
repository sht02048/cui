import { agentRules, toBlockDescription } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { describe, expect, it } from "vitest";

import { answers } from "./answers.fixture.js";
import type { NamedCase, RendererName } from "./eval-case.js";
import { formatResult, formatTotals } from "./report.js";
import { type AskModel, type CaseResult, runCases } from "./run-cases.js";

const pendingApproval = { title: "Delete old-reports?", status: "pending" };

const baseCase = {
  name: "sample",
  description: "A sample.",
  conversation: [{ role: "user" as const, content: "Delete old-reports." }],
  requiredBlocks: [],
  forbiddenBlocks: [],
  noUi: false,
};
const requiresApproval = {
  ...baseCase,
  requiredBlocks: [{ name: "Approval", props: { status: "pending" } }],
};
const forbidsApproval = { ...baseCase, forbiddenBlocks: ["Approval"] };
const allowsNoUi = { ...baseCase, noUi: true };

async function collect(...args: Parameters<typeof runCases>) {
  const results: CaseResult[] = [];
  for await (const result of runCases(...args)) {
    results.push(result);
  }
  return results;
}

async function run(evalCase: Omit<NamedCase, "renderers">, renderer: RendererName, ask: AskModel) {
  const cases = [{ ...evalCase, renderers: [renderer] }];
  const [result] = await collect(cases, [approval], ask);
  return result;
}

const answerWith = (answer: string) => () => Promise.resolve(answer);

describe.each(["a2ui", "json-render"] as const)("an answer for %s", (renderer) => {
  const { text, showBlock, unreadable } = answers[renderer];
  const approvalAnswer = showBlock("Approval", pendingApproval);

  it.each([
    ["has the required block", requiresApproval, approvalAnswer],
    ["leaves out the forbidden block", forbidsApproval, text],
    ["has only text when no UI is expected", allowsNoUi, text],
  ])("passes when it %s", async (_, evalCase, answer) => {
    expect(await run(evalCase, renderer, answerWith(answer))).toMatchObject({ status: "passed" });
  });

  it.each([
    ["misses the required block", requiresApproval, text, "Required block Approval is missing."],
    [
      "has the required block with other props",
      requiresApproval,
      showBlock("Approval", { ...pendingApproval, status: "answered" }),
      'Required block Approval does not have the props {"status":"pending"}',
    ],
    [
      "has the forbidden block",
      forbidsApproval,
      approvalAnswer,
      "Forbidden block Approval is in the answer.",
    ],
    [
      "has UI when no UI is expected",
      allowsNoUi,
      approvalAnswer,
      "Expected text only, but the answer has UI (Approval).",
    ],
    ["has UI that cannot be read", allowsNoUi, unreadable, "cannot be shown"],
  ])("fails when it %s", async (_, evalCase, answer, failure) => {
    expect(await run(evalCase, renderer, answerWith(answer))).toMatchObject({
      status: "failed",
      failures: [expect.stringContaining(failure)],
      answer,
    });
  });

  it("comes from a request with the block, the shared rules, and the conversation", async () => {
    const requests: Parameters<AskModel>[0][] = [];
    await run(forbidsApproval, renderer, (request) => {
      requests.push(request);
      return Promise.resolve(text);
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.messages).toEqual(baseCase.conversation);
    for (const part of [toBlockDescription(approval), ...agentRules]) {
      expect(requests[0]?.system).toContain(part);
    }
  });

  it("counts as an error, not a failure, when the model call fails", async () => {
    const result = await run(requiresApproval, renderer, () => Promise.reject(new Error("429")));

    expect(result).toMatchObject({ status: "error", reason: "429" });
  });
});

it("reads a component that A2UI creates together with its surface", async () => {
  const createSurface = {
    surfaceId: "chat",
    catalogId: "https://example.com/catalogs/chat/v1.json",
    components: [{ id: "root", component: "Approval", ...pendingApproval }],
  };
  const answer = `<a2ui-json>${JSON.stringify([{ version: "1.0", createSurface }])}</a2ui-json>`;

  expect(await run(requiresApproval, "a2ui", answerWith(answer))).toMatchObject({
    status: "passed",
  });
});

it.each([
  ["a root that does not exist", '{"op":"add","path":"/root","value":"main"}'],
  ["an element without a type", '{"op":"add","path":"/elements/main","value":{"props":{}}}'],
])("fails a json-render spec with %s", async (_, line) => {
  const answer = `\`\`\`spec\n${line}\n\`\`\``;

  expect(await run(forbidsApproval, "json-render", answerWith(answer))).toMatchObject({
    status: "failed",
    failures: [expect.stringContaining("cannot be shown")],
  });
});

it("reports each result and the totals", async () => {
  const results = await collect(
    [
      { ...forbidsApproval, renderers: ["a2ui", "json-render"] },
      { ...requiresApproval, renderers: ["a2ui"] },
    ],
    [approval],
    answerWith("Done."),
  );

  expect(results.map(formatResult)).toEqual([
    "PASS  sample [a2ui]",
    "PASS  sample [json-render]",
    "FAIL  sample [a2ui]\n  - Required block Approval is missing.\n  Answer:\n    Done.",
  ]);
  expect(formatTotals(results)).toBe("2 passed, 1 failed, 0 errors, 3 total");
});
