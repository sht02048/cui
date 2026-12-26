import { z } from "zod";

import type { PackageJson } from "./package-json.ts";

export const rendererSchema = z.enum(["a2ui", "json-render"]);

export type Renderer = z.infer<typeof rendererSchema>;

export const ADAPTERS: Record<Renderer, string> = {
  a2ui: "@cuikit/a2ui",
  "json-render": "@cuikit/json-render",
};

const RENDERER_PACKAGES: Record<Renderer, string> = {
  a2ui: "@a2ui/react",
  "json-render": "@json-render/react",
};

export function detectRenderers(packageJson: PackageJson): Renderer[] {
  return rendererSchema.options.filter(
    (renderer) =>
      packageJson.packages.has(RENDERER_PACKAGES[renderer]) ||
      packageJson.packages.has(ADAPTERS[renderer]),
  );
}
