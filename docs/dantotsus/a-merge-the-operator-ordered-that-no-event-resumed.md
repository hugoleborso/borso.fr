---
date: 2026-12-20
introduced-at: implementation
detected-at: operator-deploy
severity: medium
related-pr: '#411'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/merge-deploys-prod.core.ts]
time-to-detect: minutes
tags: [hooks, merge, process, operator, meta]
zone: scripts/hooks/checks/merge-deploys-prod.core.ts
recurs: none (PR #509's sweep row 19 saw the operator say merge twice and filed it under the merge queue)
---

# A merge the operator ordered that no event resumed

## User impact

The operator wrote "Merge it" about PR #535 at 18:41:14 UTC to the shipping session of PR #532. PR #535 merged at 18:56:17, after he wrote "merge it" a second time at 18:54:41, to the sweep session (measured, both transcripts). PR #509's sweep row 19 records the same second message.

## Causal chain

- The operator gave the merge order twice.
  - Why? The first session never merged.
    - Why? `merge-on-moved-base` refused at 18:41:57, because PR #534 had landed on `main` 50 s earlier and changed three of the same files. The session merged `main` in and pushed.
      - Why did it not merge once CI went green? Its turn ended at 18:48 after the stack delete, saying "I merge it once CI is green", and nothing woke it.
        - Why? The refusal told it to "wait for the check_suite event", and that event reaches only a session subscribed to the pull request. The sweep session had unsubscribed at 17:59:28. The shipping session had never subscribed.

## Root cause of occurrence

Thought: a session that pushes to a pull request receives its CI events. Actually: `subscribe_pr_activity` delivers them, one session at a time, and only after the call. The refusal named the event without naming the call.

## Detection failure causes

- The hook fired as designed. Its last line assumed a subscription nobody held.
- The two sessions pushed to one branch without a message, so neither knew the other waited. Two pushes at 18:43 and 18:48 cancelled the runs under them, which `ci.yml`'s `cancel-in-progress` does by design.

## Countermeasure

The sweep session merged at 18:56:17, pinned to `5a0e94c`, once the second order came.

## Eradication

The refusal names the call that delivers the event.

```diff
- Merge main into the branch, push, wait for the check_suite event, then merge.
+ Merge main into the branch, push, subscribe to this pull request so its check_suite event wakes this session, then merge.
```

Level 2. A GitHub merge queue would remove the refusal itself, and it is filed for the operator in `docs/operator-backlog/main-merge-queue.md`. Auto-merge was rejected: the `main` ruleset requires no check, so it would merge at once. The test pins the line, and `merge-deploys-prod.core.test.ts` passes.
