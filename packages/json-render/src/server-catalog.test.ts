import { createCatalog } from "@cuikit/json-render/catalog";
import { approvalDefinition } from "@cuikit/registry/approval.schema";
import { expect, it, vi } from "vitest";

const rejectReact = vi.hoisted(() => () => {
  throw new Error("A server catalog must not import React.");
});
vi.mock("react", rejectReact);
vi.mock("react/jsx-runtime", rejectReact);

it("creates the prompt from a block schema file without React", () => {
  expect(createCatalog([approvalDefinition]).prompt()).toContain(
    "Asks the user to approve or decline one action before the agent takes it. Emits `approve` or `decline`.",
  );
});
