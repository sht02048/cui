import type { ProcessableMessage } from "@a2ui/web_core";

export const CATALOG_ID = "https://example.com/catalogs/chat/v1.json";
export const SURFACE_ID = "chat";

const createSurface: ProcessableMessage = {
  version: "1.0",
  createSurface: { surfaceId: SURFACE_ID, catalogId: CATALOG_ID },
};

export const withSurface = (updates: readonly ProcessableMessage[]) => [createSurface, ...updates];

interface SentBlock {
  component: string;
  props: object;
  boundProp: string;
  boundValue: string | undefined;
}

export const toComponentUpdate = (component: string, properties: object): ProcessableMessage => ({
  version: "1.0",
  updateComponents: {
    surfaceId: SURFACE_ID,
    components: [{ id: "root", component, ...properties }],
  },
});

export function toBlockUpdates({
  component,
  props,
  boundProp,
  boundValue,
}: SentBlock): ProcessableMessage[] {
  const updateComponents = toComponentUpdate(component, {
    [boundProp]: { "@path": `/${boundProp}` },
    ...props,
  });
  return boundValue === undefined
    ? [updateComponents]
    : [
        updateComponents,
        {
          version: "1.0",
          updateDataModel: {
            surfaceId: SURFACE_ID,
            path: "/",
            value: { [boundProp]: boundValue },
          },
        },
      ];
}
