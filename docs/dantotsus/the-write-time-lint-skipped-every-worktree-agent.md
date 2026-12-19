---
date: 2026-12-15
introduced-at: implementation
detected-at: linter
severity: medium
related-pr: '#493'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/lint-write.core.ts]
time-to-detect: hours
tags: [eslint, hooks, harness, agents, self-improvement-loop]
zone: scripts/hooks/checks/lint-write.core.ts
weak-point: gate-measures-nothing
recurs: [the-rule-that-spoke-only-at-the-commit]
---

# The write-time lint skipped every worktree agent

## User impact

The users are the agents of PR #493 and the operator who paid for their
rounds. Three agents on 2026-12-15 wrote a feature, tested it, then met the
lint gate and rebuilt the code.

| | Seen | Expected |
| --- | --- | --- |
| `registration.core.ts` 408 lines, `registration.service.ts` 356, `registration.repository.ts` 314 | `max-lines` at `pnpm run lint`, after the tests passed (friction log L115) | the report one write after line 301 |
| A status GET per click in the site | `borso(no-request-fan-out-in-site)` at lint, after the route, its e2e and the query were written (L121) | the report at the write of the query |
| `shotgun-request.service.ts` at 403 lines | `max-lines` at lint (L128) | the report at the write |

## Causal chain

- Three agents learned of a lint rule after building on the shape it forbids.
  - `lint-write`, the PostToolUse check that lints each written file, returned
    nothing for their writes.
    - `resolveProjectFile` returned `null` for any path under
      `.claude/worktrees/`:

      ```ts
      const isWorktree = path.startsWith(`${root}/.claude/worktrees/`);
      return !isWorktree && path.startsWith(`${root}/`) ? { root, path } : null;
      ```

      - PR #411 added that skip because a worktree path, linted from the main
        checkout, missed the config's override globs. Skipping was safe while
        few agents ran in worktrees.
        - PR #493 added `agent-runs-in-worktree`, which refuses any subagent
          without `isolation: "worktree"`. From then on every agent that writes
          code writes under `.claude/worktrees/`, and the skip covered all of
          them. (Method)

## Root cause of occurrence

*Thought a hook's exception for a rare path stays rare. Actually the same PR
that made the path universal kept the exception, so a check that lints every
write linted no agent's write.* (Method)

The skip was written for a case, not for a property. Nothing tied it to the
rule that decides where agents write.

## Detection failure causes

- **The check's own tests:** one test asserted the skip as intended behaviour
  ("skips a subagent worktree, whose paths miss the config override globs").
- **Silence is a pass:** a write-time lint that returns nothing looks the same
  as a clean file.
- **The PR that moved agents:** its diff touched `worktree-agent-starts-on-branch`
  and added `agent-runs-in-worktree`, and nothing pointed at `lint-write`.

## Countermeasure

`lint-write` now lints a worktree file against its worktree's own root: the
worktree's `.oxlintrc.json` and `node_modules/.bin/oxlint`, with the config
and file passed as absolute paths. The hook runner runs every command from the
main checkout (`scripts/hooks/hook-runner.adapter.ts`), and oxlint matches
override globs relative to the config file, not the working directory
(measured by the sweep's `impl-meta` agent).

## Eradication

**Type:** DevX check (level 2).

**Reference:** `scripts/hooks/checks/lint-write.core.ts` `resolveProjectFile`
returns `AGENT_WORKTREE_ROOT.exec(path)?.[1] ?? root`, the same pattern
`worktree-dependencies.core.ts` uses. The skip and its test are deleted.

**Proof it can fail:** a 321-line probe at
`.claude/worktrees/agent-a53f5d272e5e19a72/apps/last-loop-lepin/site/src/zz-probe.ts`
with one `window.localStorage` line, sent through `scripts/hooks/hook.ts` as a
PostToolUse Write (measured, 2026-12-15). The new check printed
`max-lines (321)` and `borso(no-browser-storage-outside-adapter)`, a rule only
the site override enables, so the globs match. The main checkout's old check
printed nothing.

**Similar instances:** `grep -rn 'worktrees/' scripts/hooks/checks/*.core.ts`
lists the checks that treat a worktree path specially. `format-write` formats
worktree files with the main checkout's binary, and oxfmt finds the config
beside the file, so it is unaffected.
