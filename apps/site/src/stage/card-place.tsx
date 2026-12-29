import "./card-place.css";

import type { Block } from "@cuikit/core";
import type { ReactNode } from "react";

import { useHydrated } from "./use-hydrated.ts";

interface CardPlaceProps {
  block: Block;
  isFirstCard: boolean;
  children: ReactNode;
}

export function CardPlace({ block, isFirstCard, children }: CardPlaceProps) {
  const hydrated = useHydrated();
  return <div data-first-card={isFirstCard ? block.name : undefined}>{hydrated && children}</div>;
}
