---
date: 2026-12-31
introduced-at: conception
detected-at: local
severity: medium
related-pr: '#208'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [scripts/pre-push-range.sh, scripts/pre-push-passed.sh, scripts/pre-push-range.test.ts]
time-to-detect: two months
tags: [git, hooks, pre-push, gates, agents]
zone: scripts/pre-push-range.sh
recurs: [the-merge-that-re-gated-the-whole-branch]
---

# Pre-push: 1,911 files gated under a new branch name instead of 7

## User impact

An agent pushed 7 changed files under a new branch name, on a commit pushed six
minutes earlier under another name. Its push was stopped after 34 min.

| Push of `76897fb56`, 2026-12-31, 11:06 UTC | Seen | Expected |
| --- | --- | --- |
| Files gated | 1,911 | 7 |
| Time | stopped at 34 min | unknown, the push was not run again |

The 34 min come from the friction log. The two counts were replayed in a clone
with the script before and after, with `origin/main` at `58dec01fc`.

## Causal chain

- The push gates 1,911 files.
  - because its base is `58dec01fc`, the commit of `main` the branch left, and
    `76897fb56` holds everything a long branch has changed since:

    ```sh
    if [ -z "$remote_sha" ]; then
      report "$whole_branch" "the whole branch since main (no remote ref for this branch yet)"
    ```

    - because git gives a hook the last pushed commit of the same name only.
      A new name gives zeros, whatever `origin` holds under other names.
      - because the script takes these zeros for « nothing was gated yet », and
        each kaizen subject is pushed under a name of its own.

**Trigger.** `git push origin HEAD:refs/heads/<new name>` on a commit already pushed.

## Root cause of occurrence

*Thought a branch new to origin carries work no gate has seen, actually a name
is a label: the commits under it can have been gated under another one, and the
machine keeps the list of those it gated.* (Method)

The header of the script holds the idea: « An empty remote sha means the branch
does not exist upstream yet ». Git's documentation of the hook says what the
zeros mean, and it is only that: « If the foreign ref does not yet exist the
`<remote-object-name>` will be the all-zeroes object name »
([githooks](https://git-scm.com/docs/githooks#_pre_push)).

The list exists since `0a30d78be`, of 27 December. `scripts/pre-push-passed.sh`
writes it at each push, for the validator. The range never read it.

## Detection failure causes

- **Test:** `pre-push-range.test.ts` had a case for a new branch, and it asserted the whole branch. Its branch held one file, none of them gated.
- **The entry before this one:** it keeps « every range case this hook has failed on », so a push shape nobody had met yet had no case.
- **CI:** it never runs the hook.
- **The hook's own line:** « the whole branch since main (no remote ref for this branch yet) » reads as the normal case.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, replayed | 1,911 files |
| Start from what any branch of `origin` holds | ours, prototype, `git rev-list --not --remotes=origin` | 7 files. Set aside: a commit can be on `origin` without having passed a gate |
| Start from the newest commit this machine gated | ours, `scripts/pre-push-passed.sh` | 7 files. **Shipped** |
| Start from the last commit that passed on `main` | [Nx](https://github.com/nrwl/nx-set-shas), which takes « the previous _successful_ commit on the `master` as the BASE » | The same idea, on `main` alone: 1,911 files here, since the work was on a branch |
| Only delete: gate nothing on a new name | ours, read | Set aside: the first push of a real branch would run no gate |

## Countermeasure

`pre-push-passed.sh --nearest` prints the newest recorded commit under `HEAD`.
The range uses it as it uses the remote commit of an ordinary push, the merge of
`main` included. Replayed on the push above: 7 files.

## Eradication

The range no longer deduces what was gated from a branch name. It reads the
record of what passed, for a new name and for a push that rewrites its branch.
Without a record, as in a fresh clone, `main` stays the base. CI still checks
the whole pull request.

The record holds the same promise as an ordinary push, no more: the files
between two pushes passed, each push starting where the one before ended.

**Reference:** the commit adding this file.

```diff
-if [ -z "$remote_sha" ]; then
-  report "$whole_branch" "the whole branch since main (no remote ref for this branch yet)"
+  remote_sha=$("$(dirname "${BASH_SOURCE[0]}")/pre-push-passed.sh" --nearest "$main_merged")
+  [ -n "$remote_sha" ] || report "$whole_branch" "the whole branch since main ($why)"
```

| Way | Run | Result |
| --- | --- | --- |
| a new branch name opened on a commit gated under another name | `scripts/pre-push-range.test.ts` | refused |
| a new branch name merges main in | `scripts/pre-push-range.test.ts` | refused |
| an amended commit alone when the commit under it was gated | `scripts/pre-push-range.test.ts` | refused |
| The commit under the new name was gated on another machine, or in a container since replaced | `scripts/pre-push-range.sh ""` in a clone with no record: 1,911 files | passes |
| The commit was gated while another file of the tree was being edited, so nothing was recorded | `scripts/pre-push-passed.sh --record`, read: it writes only from a clean tree | passes |
