---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: high
related-pr: none (the ladder that held no removal is older than the entries it graded)
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/quality/dantotsu-ways.core.ts, scripts/quality/dantotsu-schema.core.ts, .claude/agents/dantotsu-reviewer.md, scripts/gates/runner.core.ts, scripts/hooks/agent-actions.core.ts, scripts/hooks/worked-checkout.core.ts]
time-to-detect: months
tags: [dantotsu, kaizen, gates, hooks, process, agents]
zone: docs/dantotsus/README.md
weak-point: prose-stands-in-for-a-check
recurs: [the-silent-class-left-as-a-proposal, the-tooling-that-gates-everything-was-checked-by-nothing, the-kaizen-question-in-the-other-box, the-merge-whose-blast-radius-nobody-printed, the-pull-request-hooks-read-the-checkout]
---

# Kaizen: 24 of December's 168 dantotsus remove what let the defect in, and 64 add a check, instead of the reverse

## User impact

The operator pays twice for one defect, and his sessions are stopped by the
tools meant to help them.

| December | Seen | Expected |
| --- | --- | --- |
| Dantotsus that name an earlier one | 80 of 168 (measured) | 0 |
| Dantotsus that repair our own tools | 112 of 168, against 56 for the applications (measured) | the applications first |
| Calls our hooks refused | 1,272, against 84 in November (measured) | 0 |
| Checks that answered « good » without looking | 24 of 27 on an empty repository (measured) | 0 |
| Hooks waiting for a tool no session has | 4 (measured) | 0 |
| Hooks that judged another folder than the command's | 6. A clean pull request was refused for the file of another checkout (measured) | 0 |

## Causal chain

- The defect returns, or the check built against it is the next defect.
  - 64 eradications add or widen a check and 31 repair one. 24 remove something (one reader's sorting of the 168).
    - A check stands beside the act and guesses it, from the text of a command or the name of a tool. Git, pnpm and Claude Code own the act. The text has endless forms, so 55 dantotsus were born in a check.
      - The repair is judged on the case that was reported. That case stops showing, and the dantotsu is closed.
        - The form asked which mechanism refuses the defect. Its ladder had a rung for a check and none for a removal.

It is the same act outside the tools. Four pull requests each repaired one state
of [Pragma's tab bar](./the-tab-bar-moved-by-the-script-that-placed-it.md), and
kept the script. The leak in the logs was closed in one application, and the
seven other copies kept it.

## Root cause of occurrence

*Thought a defect is finished when the case that showed it stops showing,
actually it is finished when what let it in is gone.* (Method)

The rule existed in words. « Subtract first » entered `CLAUDE.md` on 29 October
(`c54e32da7`), and the form filled at each defect asked for the opposite.

## Detection failure causes

- **Gate:** it read the level its author typed, and never what was left in place.
- **Review:** the reviewer received the causes before any solution, and never saw what the mechanism let through.
- **The kaizen's sources:** it reads the friction log, and a hook that refuses writes there. The tools fed the kaizen with their own refusals (inferred), and Sentry was not on the list.
- **Later:** nothing read the dantotsu again once closed. A feature has a success check at a later date, a dantotsu has none.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Ask for a removal first, in the form | ours | chosen. A removal now needs two lines, and a check needs a table |
| List every way the belief can show, and run the mechanism on each | [Project Zero](https://projectzero.google/2022/06/an-autopsy-on-zombie-in-wild-0-day.html), « Patched all paths to trigger the vulnerability, not just the one in the proof-of-concept » | chosen for the checks that stay |
| Refuse a dantotsu whose text admits a gap | ours | flags 164 of 348 entries, and misses 48 of the 114 that returned |
| Repair the 24 silent gates one by one | ours | accepts the next spelling. One runner that refuses to judge nothing replaced it |
| Hand the act back to its owner, as `worktree.baseRef` of [Claude Code](https://code.claude.com/docs/en/settings) in place of a hook | ours, run on a scripted session | works. It changes `.claude/settings.json`, so the operator decides |

## Countermeasure

The tools were repaired at their one common point. A runner owns what the 27
gates must judge. One file knows the names of the tools. The parser gives each
command its folder.

## Eradication

The ladder opens on `removed`, which asks what is gone and how to see that no
copy is left. A check has to replace one that exists. The level is computed from
the proof, and one row that passes keeps the dantotsu open. A kaizen starts from
the defects people met, before the friction of the tools.

This one is open. Most of its checks still guess an act they do not own.

**Reference:** the commit adding this file.

```diff
-eradication-level: 2
+eradication-kind: removed
```

```diff
+0. **`removed`**: the exemption, copy, step or file that let the defect
+   in is gone.
```

| Way | Run | Result |
| --- | --- | --- |
| A table with the reported way alone | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this record | refused |
| A defect that returns, the earlier entry left as it was | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this record | refused |
| The mechanism deleted later, or emptied with its path kept | `scripts/quality/check-dantotsu-front-matter.ts`, with a test moved away, then emptied | refused |
| A test that carries the way and checks something else | `scripts/quality/dantotsu-ways.core.ts`, read. It reads the texts, not the assertions | passes |
| `refused` beside a script that exists and was never run | `scripts/quality/check-dantotsu-front-matter.ts`, planted in this record | passes |
| The mechanism still there, and nothing calls it | `scripts/quality/check-dantotsu-front-matter.ts`, with its line removed from `.husky/pre-commit` | passes |
| A fix that creates the next defect | `scripts/quality/check-dantotsu-front-matter.ts`, with « The new cache drops failed reads » added here | passes |
| A way the reviewer does not name | `dantotsu-reviewer`, blind on 12 returns, 5 missed | passes |
| An empty repository | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| A script tag over two lines | `scripts/gates/run.ts non-module-scripts`, planted | refused |
| refuses the gate when it judges none of the whole tree | `scripts/gates/runner.core.test.ts` | refused |
| A knowledge entry staged with a defect, then corrected on disk | `scripts/gates/run.ts --staged knowledge-triggers`, planted. Its Python reader opens the files of the disk. CI reads the commit | passes |
| A net that is too narrow, such as a script made with `createElement` | `scripts/gates/run.ts non-module-scripts`, planted | passes |
| The four hooks, with the names of before `167d3ece2` | `node scripts/hooks/hook.ts`, end of turn on the transcript of 29 December | refused |
| A name typed in a check, `SendMessage` | `node scripts/hooks/check-settings.ts`, planted | refused |
| A session resumed on another day with other tools | `scripts/hooks/checks/hook-names-are-offered.core.ts`, run with the marker of the first day there. Reading again needs the 14 MB transcript at each turn, or a clock the hooks do not have | passes |
| The tools of a GitHub server named by an id, one of them renamed | `scripts/hooks/checks/hook-names-are-offered.core.ts`, given such tools, no hook named. Nothing in an id says GitHub | passes |
| The right name with a renamed field, `WrapUp` with its question outside `ask` | `node scripts/hooks/hook.ts`, before the call | passes |
| The same action by another tool, a file written with `mcp__github__push_files` | `node scripts/hooks/hook.ts`, before the call | passes |
| A value inside the call, the skill `x:visual-validation` in a subagent | `node scripts/hooks/hook.ts`, before the call | passes |
| A new tool beside a known one, `publish_page` beside `publish_files` | `node scripts/hooks/hook.ts`, end of turn with both offered | passes |
| is judged on the checkout the command moves to, whatever the one it starts in holds | `scripts/hooks/checks/gh-pr-create.core.test.ts`, planted in `scripts/hooks/checks/gh-pr-create.core.ts`. Before, `cd <worktree> && gh pr create` is judged on the files of main | refused |
| refuses a merge from the worktree the command moves to, when that one holds the work | `scripts/hooks/checks/merge-strands-no-work.core.test.ts`, planted in `scripts/hooks/checks/merge-strands-no-work.core.ts`. Before, the work left in the worktree is not seen | refused |
| `bash run.sh`, where the script moves to a worktree | `node scripts/hooks/hook.ts`, on a worktree with 1 app file changed. It reads the folder the call starts in | passes |
| A folder the parser does not read, as `cd $HOME/<worktree>`, `cd ~/<worktree>`, `pushd <worktree>` or `cd` inside `bash -c` | `node scripts/hooks/hook.ts`, once for each, on the same worktree | passes |
| A file written by its full path, from another checkout | `node scripts/hooks/hook.ts`, after a Python command that writes to an absolute path | passes |
| A new check calls `world.run('git', ...)` and names no folder | read in `scripts/hooks/check.core.ts`, where the type allows it | passes |
