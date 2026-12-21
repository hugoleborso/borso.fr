---
summary: 'A git worktree whose `node_modules` is a symlink to the main checkout resolves `@borso/*` workspace packages to the main checkout source, so a base synth there builds HEAD code; relink `node_modules/@borso` inside the worktree.'
triggers:
  commands:
    - 'git\s+worktree\s+add\b'
---

# A worktree with borrowed `node_modules` builds the main checkout

pnpm links each workspace package, such as `@borso/infra`, as a symlink inside
`node_modules/@borso/`. That link points into the checkout that ran
`pnpm install`. A worktree that borrows `node_modules` by symlinking it to the
main checkout therefore imports the main checkout's source, not its own.

On PR #455 the technical validator synthesized pragma at the base SHA in a
worktree whose `apps/pragma/node_modules` was symlinked to the main checkout.
`cdk synth` failed with `PathNotUnderRoot`, because `@borso/infra` resolved to
the main checkout at HEAD. It synthesized once `node_modules/@borso` was
relinked to the worktree's own packages (measured by the validator).

To compare a base synth with HEAD, run `pnpm install --offline` in the
worktree, or relink `node_modules/@borso/<package>` to the worktree's copy
before `cdk synth`.

## oxlint skips a single file inside `.claude/worktrees/`

On PR #532, `pnpm exec oxlint apps/pragma/api/src/auth/credentials.service.ts`
run from a worktree root printed `No files found to lint`, while
`pnpm exec oxlint apps/pragma` linted normally (observed by the `pragma`
agent). The main checkout's `.gitignore` lists `.claude/worktrees/`, which
oxlint reads above the worktree (inferred). Lint a directory from a worktree.

## A shared module its consumers have not committed yet

`scripts/quality/check-shared-package-admission.ts` refuses a
`packages/shared/` export fewer than two apps import, so the main session
cannot commit a shared module before its app slices. A worktree agent starts
from the committed branch, so on PR #532 each app agent copied the module from
the main checkout's working tree (observed by the main session). Give the app
agents the shared module's path in their brief, and commit it with its first
two consumers.
