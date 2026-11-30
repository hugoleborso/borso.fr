---
date: 2026-11-30
introduced-at: conception
detected-at: local
severity: medium
related-pr: none (the commit-comment report predates the sweeps that record pull requests for it)
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: []
time-to-detect: days
tags: [ci, github-actions, mutation]
zone: .github/workflows/full-suite.yml
weak-point: gate-measures-nothing
recurs: none (a-config-change-no-mutation-run-read and three-million-pixels-per-mutant are the two failures; this is why neither was seen)
---

# A red main reported to a page nobody opens

Status: proposal. The operator chooses where a red `full-suite` is reported, and the chosen option ships in a later kaizen.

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
  - Why did seven green runs among the red ones not prompt a look? A suite that alternates reads as flaky (stated in `three-million-pixels-per-mutant.md`).

## Root cause of occurrence

*Thought a comment on the failing commit is a report. Actually a report is only as good as the place its reader already looks, and no reader of this repository looks at commits on `main`.*

The session tool that watches GitHub says what a session can hear, read this session: "Subscribe this session to GitHub activity on a pull request. Once subscribed, comments, reviews, CI results and other PR events are delivered into this conversation." A comment on a commit of `main` is none of these.

## Detection failure causes

- **CI on pull requests:** each pull request runs scoped suites by design. `full-suite` is the only unscoped run, and it runs only on `main`.
- **Sessions:** none reads `main`'s check runs at its start. `install-repo-deps.sh` checks the branch context and nothing about `main`'s health.
- **Monitoring:** the commit comment is the monitoring, and it lands where no agent and no routine of the operator's looks.

## Countermeasure

Proposed, one of these.

| Option | What the operator sees day to day | Cost |
| --- | --- | --- |
| A. Every session's start banner says `main`'s `full-suite` is red, with the run link, when its last completed run failed | Nothing new. A session that starts on a red `main` says so in its first reply and, as CLAUDE.md asks, fixes it in its own pull request | One `gh api` read per session start. A feature session may spend its first work on someone else's break |
| B. `report-failure` opens one GitHub issue labelled `red-main`, and the next green run closes it | An issue appears in his GitHub notifications when `main` goes red, and closes itself when it is green again | A second channel to read. No session sees it unless one is subscribed |
| C. Keep the commit comment | What he sees now | `main` can stay red for days again |

Recommended: A. It needs nobody, and it lands where the reader already looks.

## Eradication

Proposed: level 4, detection, for A or B. Option A puts the check in `install-repo-deps.sh` next to the branch-context check, so it runs in the same place as every other start-of-session fact. Its proof would be a session started while `main`'s last `full-suite` run failed, with the banner line pasted here.

**Similar instances:** `grep -rn "createCommitComment" .github/workflows` finds only `full-suite.yml`.
