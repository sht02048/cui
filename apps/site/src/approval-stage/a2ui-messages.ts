import type { ProcessableMessage } from "@a2ui/web_core";

import type { SentApproval } from "./scenario.ts";

export const CATALOG_ID = "https://example.com/catalogs/chat/v1.json";
export const SURFACE_ID = "chat";

const createSurface: ProcessableMessage = {
  version: "1.0",
  createSurface: { surfaceId: SURFACE_ID, catalogId: CATALOG_ID },
};

export function toA2uiUpdates({ title, ...props }: SentApproval): ProcessableMessage[] {
  const updateComponents: ProcessableMessage = {
    version: "1.0",
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [{ id: "root", component: "Approval", title: { "@path": "/title" }, ...props }],
    },
  };
  return title === undefined
    ? [updateComponents]
    : [
        updateComponents,
        {
          version: "1.0",
          updateDataModel: { surfaceId: SURFACE_ID, path: "/", value: { title } },
        },
      ];
}

export const toA2uiMessages = (approval: SentApproval) => [
  createSurface,
  ...toA2uiUpdates(approval),
];
