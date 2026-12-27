---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: medium
related-pr: none (the rule arrived in f51f3a09d, for Pragma)
fix-commits: [self]
eradication-level: 2
eradication-paths: [.oxlintrc.json, lint-rules/no-default-on-unread-data.js]
time-to-detect: days
tags: [oxlint, custom-rule, tanstack-query, last-loop-lepin, banana-rush, mois-des-darons]
zone: apps/last-loop-lepin/site/src
recurs: none (the rule itself held wherever it ran)
---

# Last Loop: « 0 boucles · 0 partants » for a race nobody had read instead of « Chargement… »

## User impact

Found by the reviews of PR #615 in Last Loop, then by the rule in two other sites.

| | Seen | Expected |
| --- | --- | --- |
| Last Loop, archives, podium not read | « 0 boucles · 0 partants » | « — » |
| Last Loop, organisers, edition not read | « Aucune édition active », and a form to create one | « Chargement… » |
| Banana Rush, recap, rounds not read | « Aucun tour n'a été joué. » | « Ça charge… » |
| Mois des darons, countdown, tasks not read | 0 ready tasks | No number |

## Causal chain

- The page states a zero.
  - It counts an empty list.
    - The read has no data yet, and a default stands in for it.

      ```tsx
      const readyTasks = countReadyTasks(tasks.data?.tasks ?? []); // ❌ unread becomes none
      ```

      - The lint of these sites lets the line pass. `.oxlintrc.json` turned `borso/no-default-on-unread-data` on for `apps/pragma/site/src` alone.

## Root cause of occurrence

*Thought the rule belonged to the application whose defect it answered. Actually it reads nothing of that application, only a `??` on the `data` of a hook, which every site writes.*

The rule's own message named `ReadStatus`, a component of Pragma, and its test used a Pragma path. Running it on the nine sites on 2026-12-27 gave 26 findings, 13 of them in Last Loop, after PR #615 had repaired the others by hand over four reviews.

## Detection failure causes

- **Linter:** the rule was off outside Pragma, and nothing lists a rule that could run wider than it does.
- **Tests:** a component test answers its reads at once, so the unread moment is never drawn.
- **Review:** found them, one screen at a time, in reports 0445, 0520, 0600 and 0740.

## Countermeasure

The recap of Banana Rush says that it is loading. Mois des darons shows no number of ready tasks, and its alerts switch waits for the read. Each has a test. Five of the 26 defaults were an empty text, which draws nothing, so the rule now lets it pass.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

```diff
-      "files": ["apps/pragma/site/src/**/*.{ts,tsx}"],
-        "borso/no-default-on-unread-data": "error",
+      "files": ["apps/*/site/**/*.{ts,tsx}"],
+        "borso/no-default-on-unread-data": "error",
```

**Proof it can fail:** with the line of the countdown as it was, the lint of Mois des darons refuses it:

```
CountdownPanel.tsx:35:41: `tasks` may never have been read, and nothing in this file asks.
```

**Similar instances:** the block of `.oxlintrc.json` for Pragma's site still holds rules for Pragma alone. `no-raw-interactive-element`, `no-arbitrary-tailwind-value`, `no-bare-row-lookup` and `no-direct-query-cache-write` each name a component, a token or a function that only Pragma has, so they stay.
