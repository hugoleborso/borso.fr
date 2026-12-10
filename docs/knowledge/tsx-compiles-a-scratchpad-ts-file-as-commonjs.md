---
summary: 'A `.ts` file outside the repository has no `package.json` with `"type": "module"` above it, so `tsx` compiles it as CommonJS and refuses top-level await. Name it `.mts`, or put it under the repository.'
triggers:
  output:
    - 'Top-level await is currently not supported with the "cjs" output format'
---

# tsx compiles a scratchpad `.ts` file as CommonJS

Measured on 2026-12-09 with `pnpm exec tsx`, from the repository root.

| File | Result |
| --- | --- |
| `<scratchpad>/a.ts` holding `await Promise.resolve(1)` | `ERROR: Top-level await is currently not supported with the "cjs" output format` |
| The same file renamed `<scratchpad>/a.mts` | runs |
| The same file under `scripts/` | runs |

tsx picks the module format from the nearest `package.json`. The repository's
root one says `"type": "module"`, and the scratchpad sits outside it, so a
`.ts` there is CommonJS. A `.mts` is a module wherever it lives.

On PR #473 a visual validator hit this three times, each time it copied
`scripts/browser/touch-tap.ts` to its scratchpad to change the hold. That copy
is no longer needed: `scripts/phone.sh touch '<target>' <hold ms>` holds.
