import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import { defaultClientConditions, defaultServerConditions } from "vite";

import { shikiConfig } from "./src/code-block/shiki-config.ts";

const SOURCE_CONDITION = "@cuikit/source";

export default defineConfig({
  output: "static",
  integrations: [react(), mdx()],
  markdown: { shikiConfig },
  devToolbar: { enabled: false },
  vite: {
    resolve: { conditions: [SOURCE_CONDITION, ...defaultClientConditions] },
    ssr: { resolve: { conditions: [SOURCE_CONDITION, ...defaultServerConditions] } },
  },
});
