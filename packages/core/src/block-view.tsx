import { Component, type ReactNode, useEffect } from "react";

import type { Block } from "./block-definition.js";
import type { BlockIssue } from "./block-error.js";
import type { BlockReading } from "./block-state.js";

interface BlockBoundaryProps {
  resetKey: unknown;
  fallback: ReactNode;
  onThrow?: (error: unknown) => void;
  children: ReactNode;
}

class BlockBoundary extends Component<BlockBoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    this.props.onThrow?.(error);
  }

  override componentDidUpdate(previous: BlockBoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Props of {@link BlockView}. */
export interface BlockViewProps {
  /** The block to show. */
  block: Block;
  /** The state of the block and its props, from `readBlock`. */
  reading: BlockReading<Record<string, unknown>>;
  /** Changes when the agent sends new values. A block that threw is then tried again. */
  resetKey: unknown;
  /** Sends an event of the block to the host. */
  emit: (this: void, event: string) => void;
  /** Called after each render of an `invalid` block. */
  onInvalid: (this: void, issues: readonly BlockIssue[]) => void;
  /** Called when the component of the block throws. */
  onThrow: (this: void, issues: readonly BlockIssue[]) => void;
}

/**
 * Shows a block in its current state. When the component of the block throws, the block shows its
 * `invalid` state instead, and the rest of the screen stays.
 */
export function BlockView({
  block,
  reading,
  resetKey,
  emit,
  onInvalid,
  onThrow,
}: BlockViewProps): ReactNode {
  useEffect(() => {
    if (reading.state === "invalid") {
      onInvalid(reading.issues);
    }
  });
  const notice = <block.Component state="invalid" props={undefined} emit={emit} />;
  return (
    <BlockBoundary
      resetKey={resetKey}
      fallback={
        <BlockBoundary resetKey={resetKey} fallback={null}>
          {notice}
        </BlockBoundary>
      }
      onThrow={(error) =>
        onThrow([{ path: "", message: error instanceof Error ? error.message : String(error) }])
      }
    >
      {reading.state === "invalid" ? notice : <block.Component {...reading} emit={emit} />}
    </BlockBoundary>
  );
}
