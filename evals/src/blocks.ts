import type { Block } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { connect } from "@cuikit/registry/connect";

export const blocks: readonly Block[] = [approval, connect];
