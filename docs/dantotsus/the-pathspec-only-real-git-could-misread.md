---
date: 2026-12-21
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#544'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/branch-files.core.ts, scripts/hooks/branch-files.core.test.ts]
time-to-detect: minutes
tags: [meta, hooks, git, tests]
zone: scripts/hooks/checks/mockup-before-new-screen.core.ts
recurs: none (the first pathspec defect a hook's faked git hid)
---

# The pathspec only real git could misread

## User impact

The mockup gate exists so the operator sees a new screen before it is built.
Its first version let every new screen through, and every test said it worked.

| | Seen | Expected |
| --- | --- | --- |
| 00:23:36 | 730 hook tests passed, mutation 97 % on the new check | the check refuses a new route |
| 00:23:57 | `echo > apps/talos/site/src/routes/ProbeMockupGate.tsx` passed the hook with no output | a refusal |
| 00:24:17 | `git ls-files --others -- 'apps/*/site/src/routes/'` printed nothing, and the same with `routes/*` printed the probe file | the first pathspec matches |

The session found it only because it probed the hook live before opening the
pull request. A merge on unit tests alone would have shipped a gate that
never closes.

## Causal chain

- The gate passed a new screen.
  - `git ls-files` and `git diff` matched nothing for
    `apps/*/site/src/routes/`. A trailing slash after a glob matches no file.
    - The unit tests' fake git answered by the exact argument string. Their
      keys held the same wrong pathspec as the code, so code and test agreed.
      - "Files this branch adds" was written a second time, by copying the two
        git calls from `agent-after-route`, with no test that ran git.

## Root cause of occurrence

*Thought a faked `world.run` tests the check, actually it tests only that the
check sends the strings the test expects, and a pathspec's meaning lives in
git.* (Method)

Two checks held one rule, the files the branch adds against `origin/main`
plus the untracked ones. Neither had a test against a repository.

## Detection failure causes

- **Tests:** a fake keyed by arguments cannot disagree with the code that
  produced them.
- **Mutation:** Stryker mutates the code, not the test's keys, so a wrong
  literal in both survives no mutant.

## Countermeasure

One helper, `listBranchAddedFiles(world, pathspec)` in
`scripts/hooks/branch-files.core.ts`, with the spec pattern
`ADDED_SPEC_PATTERN`. `agent-after-route` and `mockup-before-new-screen` both
call it, and drop their copies. Its git calls no longer pass
`-C <project directory>`, which the hook runner already sets as the working
directory.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this entry.

```ts
describe('listBranchAddedFiles, through real git, since a faked git answers any pathspec', () => {
it('matches nothing for a directory pathspec ending in a slash after a glob', () => {
  const world = buildRepository([staged]);
  expect(listBranchAddedFiles(world, 'apps/*/site/src/routes/')).toEqual([]);
});
```

`branch-files.core.test.ts` builds a repository in a temporary directory, with
`refs/remotes/origin/main` on its first commit, and checks a staged file, an
untracked nested file and a file outside the glob. A third check that needs
the branch's added files calls the tested helper instead of copying two git
calls.

**Proof it can fail:** the second case pins git's own behaviour, and passes
only because `routes/` matches nothing. The fake-keyed suite cannot fail the
same way: with `routes/` in both the code and its keys, it passed 730 of 730
on PR #544 (shipping transcript, 00:23:36).

**Similar instances:** `grep -rn "world.run('git'" scripts/hooks --include=*.core.ts`
lists every check whose git arguments only a fake has seen.
