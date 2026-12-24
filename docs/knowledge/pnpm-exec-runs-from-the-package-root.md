---
summary: '`pnpm exec` runs its command from the root of the package, not from the folder you are in, so a path relative to a subfolder matches nothing; pass paths from the package root.'
triggers:
  output:
    - 'No files found to lint'
---

# `pnpm exec` runs from the package root

From `apps/archipel/site/src`, `pnpm exec oxlint --type-aware
components/organisms/GameScreen.tsx` printed `No files found to lint` and
exited 1. The file exists. `pnpm exec pwd` in that folder prints
`apps/archipel`, so oxlint looked for `apps/archipel/components/...` (measured
on 2026-12-24).

Pass the path from the package root, or run from the repository root with the
whole path.
