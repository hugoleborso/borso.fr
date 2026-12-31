---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#593'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [apps/pragma/site/src/lib/band/band.setup.ts, apps/pragma/site/src/observability/error-reporting.setup.ts]
time-to-detect: a week
tags: [vitest, testing, pre-push, observability, pragma]
zone: apps/pragma/site/src/lib/band/band-collections.setup.ts
recurs: none (the earlier entries are about how many gates run at once, this one is about what one import selects)
---

# Pragma: 121 test files started by one line of the error reporting instead of 29

This explains the price of one line. It explains neither the refused push of
2026-12-31, which is [another entry](./the-tests-that-give-up-after-one-second.md),
nor the minutes of the agents: imports chose the files for 0.2 of their 133.

## User impact

| One line of `error-reporting.adapter.ts` | Seen | Expected |
| --- | --- | --- |
| Test files, tests | 121, 1,812 | 29, 763 |
| Computing, two runs each | 375 and 379 s | 144 and 184 s |
| Wait, load 5 to 14 | 211 and 164 s | 87 and 90 s |

## Causal chain

- One line of the adapter starts 121 test files.
  - because 92 of them reach it only through the module that opens the band's
    lists, by one import:

    ```ts
    import { reportStreaksReadFailed } from '../../observability/error-reporting.adapter';
    ```

    - because `2ebdf4a2a` moved the read of the flames there with its report.
      - because the documents ask for this import. Standard 06 says « every
        component calls a function that module exports », and the lint answers an
        import of Sentry with « Call the adapter there instead ».

**Trigger.** In `apps/pragma`, `pnpm exec vitest related site/src/observability/error-reporting.adapter.ts --run --project core --project core-ungated`

## Root cause of occurrence

*Thought a module that meets a failure calls the reporting itself, actually it
only has to say the failure, and start-up connects who reports.* (Method)

The standard and the lint quoted above say the first half. `onStorageFailure`, in
the same folder, already did the second.

## Detection failure causes

- **Lint:** it sends the author to the import.
- **The push of `2ebdf4a2a`:** it changed the band, so it owed those tests. The price fell on the next line of the adapter.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | 121 files |
| A listener with a default that does nothing | ours, the first prototype | 28 files, and a forgotten connection stays silent. Refused |
| A required listener, and one call at start-up whose fields are all required | ours, on the model of `onStorageFailure` | 29 files. **Shipped** |
| Refuse by lint the import of a reporting adapter outside `observability/` | ours, prototype of an earlier round | It refused 36 modules in five applications, 35 without this one. Not built |
| Report every failed read in one place, on the query cache | [TkDodo, who maintains TanStack Query](https://tkdodo.eu/blog/react-query-error-handling) | Not tried. It would report every read, where the band reports this one alone |

## Countermeasure

`startBandCollections` takes the listener as a required parameter.
`error-reporting.setup.ts` hands over the three reports of the band in one call.

## Eradication

A report of the band left out does not compile. The band itself can no longer
lose one in silence. The next author can still import the adapter from another
module, because standard 06 still asks for it, so this entry stays open.

**Reference:** the commit adding this file.

```diff
-    streaks: open('streaks', BAND_LISTS.streaks, reportStreaksReadFailed),
+    streaks: open('streaks', BAND_LISTS.streaks, tellStreaksUnread),
```

| Way | Run | Result |
| --- | --- | --- |
| The report of the flames left out at start-up | `pnpm --filter @borso-app/pragma run typecheck`, TS2741 | refused |
| The listener left out where the lists open | `pnpm --filter @borso-app/pragma run typecheck`, TS2554 | refused |
| The adapter imported again by a module every screen loads | `pnpm exec oxlint --type-aware` accepted that import before this change | passes |
| The same import in Borsouvertures | `git grep -n "observability/error-reporting.adapter'" -- apps/borsouvertures/site/src`, reached by 40 test files | passes |
