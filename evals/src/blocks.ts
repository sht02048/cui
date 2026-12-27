import type { Block } from "@cuikit/core";
import { approval } from "@cuikit/registry/approval";
import { connect } from "@cuikit/registry/connect";
import { draft } from "@cuikit/registry/draft";

export const blocks: readonly Block[] = [approval, connect, draft];
