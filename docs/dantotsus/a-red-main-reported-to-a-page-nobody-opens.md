---
date: 2026-11-30
introduced-at: conception
detected-at: local
severity: medium
related-pr: none (the commit-comment report predates the sweeps that record pull requests for it)
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/install-repo-deps.sh]
time-to-detect: days
tags: [ci, github-actions, mutation]
zone: .github/workflows/full-suite.yml
weak-point: gate-measures-nothing
recurs: none (a-config-change-no-mutation-run-read and a-test-three-times-slower-on-main-than-on-its-pull-request are the two failures; this is why neither was seen)
---

# A red main reported to a page nobody opens

## User impact

`main` stayed red for four days, and every session that started in that time began from a broken base without knowing it.

| | Seen | Expected |
| --- | --- | --- |
| `full-suite` on `main`, 2026-11-26 (cf9fb626a) to 2026-11-30 (c08559a) | 16 failures in 23 runs, each followed by a `report-failure` comment on its commit (logged by the full-suite agent from `gh api .../full-suite.yml/runs`, measured) | The first red run reaches someone who fixes it the same day |
| Sessions that shipped in those four days | None mentioned it. The session behind #443 found it while fixing #439 and #440, by listing runs (measured from its friction log) | A session starting on a red `main` is told at its start |

## Causal chain

- `main` stayed red for four days.
  - Why? Nobody who could fix it saw a failure.
    - Why? The only report is a comment on the failing commit, written by `report-failure` in `.github/workflows/full-suite.yml`:

```yaml
  report-failure:
    needs: [app, infra]
    if: failure()
    steps:
      - uses: actions/github-script@v9
        with:
          script: |
            await github.rest.repos.createCommitComment({ ... });
```

      - Why does a commit comment reach nobody? Sessions subscribe to pull-request activity, and a commit comment on `main` belongs to no pull request. The operator reads previews and pull requests, not `main`'s commit pages (inferred from his seven messages in the shipping session, none about `main`).
  - Why did seven green runs among the red ones not prompt a look? A suite that alternates reads as flaky (stated in `a-test-three-times-slower-on-main-than-on-its-pull-request.md`).

## Root cause of occurrence

*Thought a comment on the failing commit is a report. Actually a report is only as good as the place its reader already looks, and no reader of this repository looks at commits on `main`.*

The session tool that watches GitHub says what a session can hear, read this session: "Subscribe this session to GitHub activity on a pull request. Once subscribed, comments, reviews, CI results and other PR events are delivered into this conversation." A comment on a commit of `main` is none of these.

## Detection failure causes

- **CI on pull requests:** each pull request runs scoped suites by design. `full-suite` is the only unscoped run, and it runs only on `main`.
- **Sessions:** none reads `main`'s check runs at its start. `install-repo-deps.sh` checks the branch context and nothing about `main`'s health.
- **Monitoring:** the commit comment is the monitoring, and it lands where no agent and no routine of the operator's looks.

## Countermeasure

The operator chose A on 2026-12-01, from these options.

| Option | What the operator sees day to day | Cost |
| --- | --- | --- |
| A. Every session's start banner says `main`'s `full-suite` is red, with the run link, when its last completed run failed | Nothing new. A session that starts on a red `main` says so in its first reply and, as CLAUDE.md asks, fixes it in its own pull request | One `gh api` read per session start. A feature session may spend its first work on someone else's break |
| B. `report-failure` opens one GitHub issue labelled `red-main`, and the next green run closes it | An issue appears in his GitHub notifications when `main` goes red, and closes itself when it is green again | A second channel to read. No session sees it unless one is subscribed |
| C. Keep the commit comment | What he sees now | `main` can stay red for days again |

A needs nobody, and it lands where the reader already looks.

## Eradication

**Type:** detection (level 4). Step 8b of `scripts/install-repo-deps.sh` reads the last completed `full-suite` run on `main` at every session start, and prints a `WARN` line with the run link when it failed. The banner is where every session already reads its tools and branch context.

```bash
runs='repos/{owner}/{repo}/actions/workflows/full-suite.yml/runs?branch=main&status=completed&per_page=1'
red_run=$(gh api "$runs" --jq '.workflow_runs[0] | select(.conclusion == "failure") | .html_url' 2>/dev/null || true)
[ -z "$red_run" ] || log "WARN: main is red, full-suite failed at $red_run. Fix it in its own pull request first."
```

**Proof it can fail:** on 2026-12-01 `main` is green and the query printed nothing. The same query limited to runs created before 2026-11-30 13:00 UTC, while `main` was red, printed `https://github.com/hugoleborso/borso.fr/actions/runs/46422654640` (measured).

**Similar instances:** `grep -rn "createCommitComment" .github/workflows` finds only `full-suite.yml`.
