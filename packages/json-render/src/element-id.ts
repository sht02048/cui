import { resolveActionParam, type UIElement } from "@json-render/core";
import { useRepeatScope, useStateStore } from "@json-render/react";

import { COMPONENT_EVENT_ACTION } from "./component-event.js";

export function useElementId(on: UIElement["on"]): string | undefined {
  const { state } = useStateStore();
  const scope = useRepeatScope();
  const param = Object.values(on ?? {})
    .flat()
    .find(({ action, params }) => action === COMPONENT_EVENT_ACTION && params?.["componentId"])
    ?.params?.["componentId"];
  const id = resolveActionParam(param, {
    stateModel: state,
    ...(scope === null
      ? {}
      : { repeatItem: scope.item, repeatIndex: scope.index, repeatBasePath: scope.basePath }),
  });
  return typeof id === "string" ? id : undefined;
}
