import type { UIElement } from "@json-render/core";

import { COMPONENT_EVENT_ACTION } from "./component-event.js";

export function findBindingProblem(on: UIElement["on"], event: string): string | undefined {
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
