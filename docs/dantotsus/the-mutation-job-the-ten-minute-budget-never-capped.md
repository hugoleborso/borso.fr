---
date: 2026-12-19
introduced-at: conception
detected-at: ci
severity: medium
related-pr: '#528'
fix-commits: [self]
eradication-level: 2
eradication-paths: [.github/workflows/ci.yml, scripts/ci-runtime-budget.test.ts]
time-to-detect: 60 minutes
tags: [kaizen, stryker, ci, budget]
zone: .github/workflows/ci.yml
recurs: none (the-full-suite-that-mutated-hooks-gated-on-change-only is a glob that selected the wrong files; here the job's cap let any selection run an hour)
---

# The mutation job the ten-minute budget never capped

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

**Type:** DevX check (level 2). `mutation` takes `timeout-minutes: 10`, and `scripts/ci-runtime-budget.test.ts` fails while any `ci.yml` job carries no cap or one past 10 min. The operator picked this option over a named 60-minute exception on 2026-12-19. A pull request whose changed pure files take longer goes red at minute 10. 11 of the last 300 green runs would have, so their sessions narrow the mutated set.

**Proof it can fail:** the test fails on `mutation` with the old cap of 60 and passes with 10 (this session).

**Library:** none. The test reads `ci.yml` as text, since no YAML parser is a root dependency (`package.json`, read this session).
