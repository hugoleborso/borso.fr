---
summary: 'Blueprint generators run from the repository root and vitest from the app workspace; the wrong directory fails with an error naming a path that never existed.'
triggers:
  output:
    - 'No test files found, exiting with code 1'
    - 'ERR_PNPM_RECURSIVE_EXEC_NO_PACKAGE'
    - 'apps/\w[\w-]*/\.claude/skills'
  commands:
    - 'pnpm\s+exec\s+tsx\s+\.\./'
---

# Every repo tool has a directory it expects, and says so badly

Four tools in this monorepo fail in four different unhelpful ways when run from
the wrong directory. All four cost time in PR 50. The failures do not name the
real problem, so they read as broken tooling.

| Tool | Run it from | What the wrong directory looks like |
| --- | --- | --- |
| Blueprint generators | repo root | `ERR_MODULE_NOT_FOUND: Cannot find module '/home/user/borso.fr/apps/pragma/.claude/skills/blueprint/blueprint-indexing.ts'` — the path is resolved relative to `cwd`, so the error names a file that was never supposed to exist |
| `vitest` | the app workspace (`apps/<slug>`) | `No test files found, exiting with code 1`, then a list of `include` globs that clearly cover the file you just named. The root has its own vitest config for `eslint-rules/**`, and the app's projects (`core`, `back-e2e`) only exist under the app |
| `pnpm exec <anything>` | any workspace, or the root | `ERR_PNPM_RECURSIVE_EXEC_NO_PACKAGE  No package found in this workspace` when `cwd` is outside the monorepo entirely — a scratch directory, for instance |
| `scripts/*.sh` | repo root, unless the script `cd`s there itself | a script without the `cd` reads paths relative to wherever you stand. `grep -l '^cd ' scripts/*.sh` lists the scripts that `cd` to the root. Copy `cd "$(dirname "${BASH_SOURCE[0]}")/.."` into a new script. _2026-11-14_: five checks lacked it and passed on an empty tree from `apps/pragma`, see [`the-check-that-passed-on-an-empty-directory`](../dantotsus/the-check-that-passed-on-an-empty-directory.md) |

Concretely:

```bash
# from the repo root
pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts
pnpm exec tsx .claude/skills/blueprint/blueprint-heatmap.ts

# from apps/pragma, not from the root
npx vitest run --project core site/src/lib/queries/song-write-failure.core.test.ts
```

The blueprint one bites hardest because it fires inside a failed pre-commit,
when the obvious move is to re-run the command the hook just printed — from
wherever you happen to be, which is usually the app you were editing.

## Why not fix the tools

Most scripts under `scripts/` already resolve their own root, and that is the
right pattern for anything this repository owns. The two that do not are
`tsx <path>` and `vitest`, where the directory dependence belongs to the tool
rather than to us: `tsx` resolves the path argument against `cwd` by definition,
and vitest's project config is per-workspace on purpose. Wrapping them would add
a layer to maintain in exchange for a lookup that this table now answers.

`pnpm exec tsx ../<path>` run from a subdirectory such as `scripts/` resolves
the relative path from the package root, not the shell's directory, and fails
with `ERR_MODULE_NOT_FOUND` for a path one level above the checkout (PR #526,
`gate-from-git` agent). Run it from the repository root with the full path.
