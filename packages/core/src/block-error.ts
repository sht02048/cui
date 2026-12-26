/** One reason why a block cannot be shown. */
export interface BlockIssue {
  /** JSON Pointer to the prop, such as `/status`. Empty when the issue is about the whole block. */
  path: string;
  /** What is wrong, in words that an agent can use to correct the block. */
  message: string;
}

/** A block that cannot be shown. Both adapters pass it to their `onError` option. */
export interface BlockError {
  /** Name of the block, such as `Approval`. */
  block: string;
  /** Id of the element that the agent sent, or `undefined` when the message does not carry one. */
  id: string | undefined;
  /** Why the block cannot be shown. */
  issues: readonly BlockIssue[];
}

/** Receives each {@link BlockError} once. */
export type BlockErrorListener = (error: BlockError) => void;

/**
 * Wraps an error listener so that it hears the same error of the same block once, however often
 * the block renders.
 *
 * The returned function takes the object that owns the block, such as an A2UI surface, the error,
 * and, when several blocks of one owner share an id, a `place` that tells them apart. It returns
 * whether the error was new. When the listener throws, that is logged and the block stays on the
 * screen.
 */
export function createErrorReporter(onError: BlockErrorListener | undefined) {
  const reportedByOwner = new WeakMap<object, Set<string>>();
  return (owner: object, error: BlockError, place = ""): boolean => {
    const reported = reportedByOwner.get(owner) ?? new Set();
    reportedByOwner.set(owner, reported);
    const key = JSON.stringify([error.block, error.id, place, error.issues]);
    if (reported.has(key)) {
      return false;
    }
    reported.add(key);
    try {
      onError?.(error);
    } catch (failure) {
      console.error(`onError threw for ${error.block}:`, failure);
    }
    return true;
  };
}
