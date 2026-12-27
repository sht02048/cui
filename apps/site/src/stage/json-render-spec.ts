import type { Spec } from "@json-render/core";

interface SentElement {
  key: string;
  type: string;
  props: object;
  events: readonly string[];
}

export const toBlockSpec = ({ key, type, props, events }: SentElement): Spec => ({
  root: key,
  elements: {
    [key]: {
      type,
      props: { ...props },
      children: [],
      on: Object.fromEntries(
        events.map((event) => [event, { action: "cuiEvent", params: { event, componentId: key } }]),
      ),
    },
  },
});
