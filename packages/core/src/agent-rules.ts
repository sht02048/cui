/** Rules that an agent follows for every block. Both adapters pass on this list. */
export const agentRules: readonly string[] = [
  "Send at most one block that asks the user for an answer in a message.",
  "After the user answers a block, send the same block again with its `status` changed.",
];
