---
summary: 'A GitHub ruleset whose ref_name include list is empty targets no branch, so rules/branches/main answers [] while rulesets lists one; read the ruleset itself before saying a branch has no ruleset or is protected.'
triggers:
  commands:
    - 'rules/branches/'
    - 'repos/[^ ]+/rulesets'
    - 'branches/[^ ]+/protection'
---

# A ruleset with an empty include list protects no branch

_Last verified: 2026-12-01, with `gh api` from a hosted session._

GitHub answers three different questions about `main`, and they can disagree.

- `gh api repos/hugoleborso/borso.fr/rules/branches/main` lists the rules that
  apply to `main`. It answered `[]`.
- `gh api repos/hugoleborso/borso.fr/branches/main/protection` reads the
  classic branch protection. It answered 404.
- `gh api repos/hugoleborso/borso.fr/rulesets` lists the rulesets. It listed
  one, `main` (id 24956487, created 2026-10-12, `enforcement: active`).

`gh api repos/hugoleborso/borso.fr/rulesets/24956487` showed why. Its
`conditions.ref_name.include` is `[]`, so it matches no branch. Its rules,
`deletion` and `non_fast_forward`, protect nothing. The settings page still
shows it as active.

`docs/dantotsus/two-branches-took-the-same-migration-number.md` read the first
two answers as "no ruleset". The backlog row built on it asked for a new
ruleset, when the one that exists only needs `~DEFAULT_BRANCH` in its
`include` (measured in PR #448).

## How to read it

1. `rulesets` lists what exists.
2. `rulesets/<id>` shows its `conditions` and `rules`. An empty `include`
   means the ruleset does nothing.
3. `rules/branches/<branch>` is the effective result. It is the one to quote
   for "this branch is protected", and never for "no ruleset exists".
