import type { SentApproval } from "./scenario.ts";

export interface PreviewProps {
  approval: SentApproval;
  streaming: boolean;
  onEvent: (event: string) => void;
}
