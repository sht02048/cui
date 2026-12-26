---
"@cuikit/core": minor
"@cuikit/a2ui": minor
"@cuikit/json-render": minor
---

Tell a block whether it is `streaming`, `ready`, or `invalid`, and report blocks that cannot be shown through the new `onError` option of both adapters. A2UI hosts signal the end of a stream with `setStreaming` and report rejected messages with `connect`. A block that throws in A2UI no longer breaks the rest of the surface. The component of a block now has to check `state` before it reads `props`.
