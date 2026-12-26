import type { ProcessableMessage } from "@a2ui/web_core";

import type { ApprovalOptions } from "./approval-options.js";

export const CATALOG_ID = "https://example.com/catalogs/chat/v1.json";
export const SURFACE_ID = "playground";

export const updateApproval = ({ status, tone }: ApprovalOptions) =>
  ({
    version: "1.0",
    updateComponents: {
      surfaceId: SURFACE_ID,
      components: [
        {
          id: "root",
          component: "Approval",
          title: { "@path": "/title" },
          description: "This replaces the running version.",
          approveLabel: "Deploy",
          declineLabel: "Not now",
          tone,
          status,
        },
      ],
    },
  }) satisfies ProcessableMessage;

export const openApproval = [
  { version: "1.0", createSurface: { surfaceId: SURFACE_ID, catalogId: CATALOG_ID } },
  updateApproval({ status: "pending", tone: "default" }),
  {
    version: "1.0",
    updateDataModel: {
      surfaceId: SURFACE_ID,
      path: "/",
      value: { title: "Deploy to production?" },
    },
  },
] satisfies ProcessableMessage[];
