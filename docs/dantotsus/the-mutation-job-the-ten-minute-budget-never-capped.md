---
date: 2026-12-19
introduced-at: conception
detected-at: ci
severity: medium
related-pr: '#528'
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: []
time-to-detect: 60 minutes
tags: [kaizen, stryker, ci, budget]
zone: .github/workflows/ci.yml
recurs: none (the-full-suite-that-mutated-hooks-gated-on-change-only is a glob that selected the wrong files; here the job's cap let any selection run an hour)
---

# The mutation job the ten-minute budget never capped

Status: a proposal. The cap changes when a pull request's CI fails, so it waits on the operator's pick.

## User impact

The operator waited from 12:51 to 15:29 on a pull request he had asked to merge "once CI is green". Its `mutation` job ran 60 minutes and was cancelled (ci: run 50486472639).

| Expected | Seen |
| --- | --- |
| Every `ci.yml` job ends within 10 min, as `docs/standards/14-tool-runtime-budgets.md` states | `mutation` ran 60 min on PR #528, and 21 of the last 300 pull request runs passed 10 min (measured this session) |
| A cost in a closed question is measured against the budget | "3 min 9 s for borso-fr and 4 min 17 s for banana-rush", the two smallest of seven apps |

## Causal chain

- `mutation` ran 60 min on PR #528.
  - `scripts/mutate-changed.sh` ran each changed workspace's full suite, one after another, and #528 changed all seven configs.
    - The session offered that option at 12:11 with the cost of two apps.
      - Nothing forced a number past 10 min to fail: `mutation` carries `timeout-minutes: 60` (`.github/workflows/ci.yml:418`, read this session).
        - The 60 came with the move of Stryker from pre-push to CI on 2026-10-29 (`git log -S'timeout-minutes: 60'`, commit bff04a955).
        - Standard 14 says the budget is "Enforced by `timeout-minutes: 10` on every job of `ci.yml`", and no check reads `ci.yml` against it.
- The second question, at 13:20, still offered "one job per app" at 36 min of waiting, because the job allowed it.

## Root cause of occurrence

*Thought a job's `timeout-minutes` is the budget, actually standard 14 sets 10 min for every `ci.yml` job and the 60 on `mutation` is an exemption the standard forbids.* The session read the cap it could see and priced its options against an hour.

## Detection failure causes

- **Standard:** its *Enforced by* column names a value in a file, and nothing compares the file with the column.
- **CI:** a job over budget passes as long as it stays under its own cap, so 11 green runs over 10 min raised nothing (measured this session).
- **Self-validation:** the fix that passed, `81d2e85b2`, ran 9 min 26 s under the same 60-minute cap. It fits by 34 s, measured once.

## Countermeasure

`81d2e85b2`, shipped in PR #528, mutates only the files a widened glob adds and dry-runs other config changes. PR #528's own `mutation` took 9 min 26 s.

## Eradication

Proposed, two options for the operator.

- **Cap at 10 min (recommended):** `mutation` takes `timeout-minutes: 10`, and a test fails while any `ci.yml` job carries more than 10. A pull request whose changed pure files take longer goes red at minute 10. 11 of the last 300 green runs would have, so their sessions narrow the mutated set or split the pure-file change. Level 2, DevX check.
- **Keep 60 as the one named exception:** standard 14 lists `mutation` at 60 min and the test holds every other job at 10. Day to day nothing changes. A pull request can again wait up to an hour on mutation. Level 2, DevX check.

**Library:** none needed. The test reads `ci.yml` as text, since no YAML parser is a root dependency (`package.json`, read this session).
