import "./card-place.css";

import type { Block } from "@cuikit/core";
import { type ReactNode, useState } from "react";

import type { BlockMessage } from "./preview.ts";
import { useHydrated } from "./use-hydrated.ts";

interface CardPlaceProps {
  block: Block;
  message: BlockMessage;
  children: ReactNode;
}

export function CardPlace({ block, message, children }: CardPlaceProps) {
  const hydrated = useHydrated();
  const [firstMessage] = useState(message);
  return (
    <div data-first-card={message === firstMessage ? block.name : undefined}>
      {hydrated && children}
    </div>
  );
}
