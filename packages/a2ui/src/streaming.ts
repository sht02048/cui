import {
  type ComponentApi,
  type Signal,
  setValue,
  signal,
  type SurfaceModel,
} from "@a2ui/web_core";

const signals = new WeakMap<object, Signal<boolean>>();

export function streamingSignal(surface: object): Signal<boolean> {
  const known = signals.get(surface);
  if (known !== undefined) {
    return known;
  }
  const created = signal(true);
  signals.set(surface, created);
  return created;
}

/**
 * Tells the CUI blocks on a surface whether the agent is still sending messages for it.
 *
 * A2UI has no message for the end of a stream, so a surface counts as streaming until the host
 * calls this with `false`. From then on, a block without a required value shows that it cannot be
 * shown and `onError` is called. Call it with `true` before the agent sends more messages for the
 * same surface.
 */
export function setStreaming<T extends ComponentApi>(
  surface: SurfaceModel<T>,
  streaming: boolean,
): void {
  setValue(streamingSignal(surface), streaming);
}
