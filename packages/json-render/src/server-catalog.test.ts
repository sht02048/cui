import { createCatalog } from "@cuikit/json-render/catalog";
import { approvalDefinition } from "@cuikit/registry/approval.schema";
import { expect, it, vi } from "vitest";

vi.mock("react", () => {
  throw new Error("A server catalog must not import React.");
});

it("creates the prompt from a block schema file without React", () => {
  expect(createCatalog([approvalDefinition]).prompt()).toContain(
    "Asks the user to approve or decline one action before the agent takes it. Emits `approve` or `decline`.",
  );
});
