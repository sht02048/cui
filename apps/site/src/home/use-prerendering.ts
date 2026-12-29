import { useSyncExternalStore } from "react";

const CHANGE = "prerenderingchange";

function subscribe(onChange: () => void) {
  document.addEventListener(CHANGE, onChange);
  return () => document.removeEventListener(CHANGE, onChange);
}

export const usePrerendering = () =>
  useSyncExternalStore(
    subscribe,
    () => "prerendering" in document && document.prerendering === true,
    () => false,
  );
