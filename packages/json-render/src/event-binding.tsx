import type { UIElement } from "@json-render/core";
import type { ComponentRenderer, ComponentRenderProps } from "@json-render/react";

import { COMPONENT_EVENT_ACTION } from "./component-event.js";

function findBindingProblem(on: UIElement["on"], event: string): string | undefined {
  const binding = on?.[event];
  if (binding === undefined) {
    return `\`on.${event}\` is missing, so the answer has nowhere to go.`;
  }
  const mismatch = [binding]
    .flat()
    .find(({ action, params }) => action === COMPONENT_EVENT_ACTION && params?.["event"] !== event);
  return mismatch === undefined
    ? undefined
    : `\`on.${event}\` must pass \`event: "${event}"\` to ${COMPONENT_EVENT_ACTION}.`;
}

export function withBindingCheck(Component: ComponentRenderer): ComponentRenderer {
  return function CheckedComponent(props: ComponentRenderProps) {
    const { element, emit } = props;
    const emitChecked = (event: string) => {
      const problem = findBindingProblem(element.on, event);
      if (problem !== undefined) {
        console.error(`${element.type} did not send \`${event}\`: ${problem}`);
        return;
      }
      emit(event);
    };
    return <Component {...props} emit={emitChecked} />;
  };
}
