import type { UIElement } from "@json-render/core";

import { COMPONENT_EVENT_ACTION } from "./component-event.js";
import { useParamResolver } from "./param-resolver.js";

export function useElementId(on: UIElement["on"]): () => string | undefined {
  const resolveParam = useParamResolver();
  return () => {
    const param = Object.values(on ?? {})
      .flat()
      .find(({ action, params }) => action === COMPONENT_EVENT_ACTION && params?.["componentId"])
      ?.params?.["componentId"];
    const id = resolveParam(param);
    return typeof id === "string" ? id : undefined;
  };
}
