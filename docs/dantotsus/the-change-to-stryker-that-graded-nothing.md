---
date: 2027-01-01
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#633'
fix-commits: [self]
eradication-kind: check
eradication-paths: [scripts/gates/no-racy-pipelines.gate.ts, .husky/pre-commit, .github/workflows/ci.yml]
time-to-detect: unknown
tags: [ci, gates, shell, stryker, mutation]
zone: scripts/mutate-changed.sh
recurs: [the-gate-that-failed-on-a-broken-pipe]
---

# Mutation job: 0 workspace dry-runs after a change to Stryker's setup instead of all

## User impact

| A change to `stryker.shared.js` among 3,000 changed files | Seen | Expected |
| --- | --- | --- |
| Workspaces dry-run | 0 | every one |
| What the script answers | green | green, or the workspace that fails |

Pull request 633 changes 2,692 files and `stryker.shared.js`. Its job printed
« line 93: echo: write error: Broken pipe » and went on. Nobody was told.

## Causal chain

- The job skips the dry run of every workspace.
  - because the script read « no shared file changed » when one had:

    ```sh
    if echo "$changed" | grep -qxE 'stryker\.shared\.js|…'; then
    ```

    - because `grep -q` stops at the match, `echo` is cut before its end, and
      `pipefail` gives the pipeline the failure of `echo`.
      - because the list is longer than the pipe holds, 64 KB. A short list is
        written whole before `grep` stops, so every test and every usual pull
        request answers right.

**Trigger.** `bash -c 'set -euo pipefail; if echo "$c" | grep -qx first; then echo yes; else echo no; fi'`
with `first` at the head of `$c`. With 500 paths it answers « no » 0 times in 50, with 3,000 paths 50 times in 50.

## Root cause of occurrence

*Thought `echo "$text" | grep -q` asks whether the text holds a word, actually
under `pipefail` it also asks whether the text fits in the pipe.* (Material)

## Detection failure causes

- **The gate of 2026-08-18** holds this defect, and reads only the pipelines that start with `find` or `git ls-files`. Its author took the walk for the cause. The cause is the reader that stops early.
- **Tests:** each one changes a handful of files.
- **CI:** it prints the write error in the middle of the log, and the job is green.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| `grep -q … <<<"$text"` | ours, `scripts/preflight-cloudfront-aliases.sh` | No pipe, so nothing to cut. **Shipped** |
| `grep … >/dev/null`, which reads to the end | ours, reasoned | Right, but the next author adds `-q` back. Set aside |
| Keep the pipe, and be careful | [ShellCheck, SC2143](https://www.shellcheck.net/wiki/SC2143) | It proposes `-q` and warns that `pipefail` « may interfere with this rewrite ». A warning nobody reads here. Set aside |
| Only delete `pipefail` | ours, reasoned | A command that fails before a pipe passes for a success. Set aside |

## Countermeasure

Four pipelines of three scripts lose their pipe. The hooks of `.husky/` keep
theirs, because they run without `pipefail`.

## Eradication

`scripts/gates/no-racy-pipelines.gate.ts` refuses a pipe into `grep -q` in any
script under `pipefail`, whatever writes into it. The commit and CI run it.

**Reference:** the commit that widens `scripts/gates/no-racy-pipelines.gate.ts`.

```diff
- if echo "$changed" | grep -qxE 'stryker\.shared\.js|…'; then
+ if grep -qxE 'stryker\.shared\.js|…' <<<"$changed"; then
```

**Success check.** On 2027-01-15, `gh run view --log` of the last mutation job of
`main` holds no « Broken pipe ». On 2027-01-01, 13 of the 18 red shards of pull request 633 held one.

| Way | Run | Result |
| --- | --- | --- |
| a long text piped into grep -q | `scripts/gates/planted-defects.test.ts` | refused |
| a command piped into grep --quiet | `scripts/gates/planted-defects.test.ts` | refused |
| a walk piped into head | `scripts/gates/planted-defects.test.ts` | refused |
| dry-runs every workspace when a long change holds stryker.shared.js | `scripts/mutate-changed.test.ts` | refused |
| A text other than a walk piped into `head` | `scripts/install-repo-deps.sh`, which reads one short line that way | passes |
