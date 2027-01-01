---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#593'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [apps/pragma/site/src/lib/told-failures.setup.ts, apps/pragma/site/src/observability/error-reporting.setup.ts, lint-rules/no-vendor-sdk-outside-adapter.js]
time-to-detect: a week
tags: [vitest, testing, pre-push, observability, pragma]
zone: apps/pragma/site/src/lib/band/band-collections.setup.ts
recurs: none (the earlier entries are about how many gates run at once, this one is about what one import selects)
---

# Pragma: 121 test files started by one line of the error reporting instead of 14

This explains the price of one line. It explains neither the refused push of
2026-12-31, which is [another entry](./the-tests-that-give-up-after-one-second.md),
nor the minutes of the agents: imports chose the files for 0.2 of their 133.

## User impact

| One line of `error-reporting.adapter.ts` | Seen | Expected |
| --- | --- | --- |
| Test files | 121 | 14 |

A first repair, of the band alone, left 29 files: 144 and 184 s of computing
instead of 375 and 379 s, two runs each. The 14 were counted, not timed.

## Causal chain

- One line of the adapter starts 121 test files.
  - because 92 of them reach it only through the module that opens the band's
    lists, by one import:

    ```ts
    import { reportStreaksReadFailed } from '../../observability/error-reporting.adapter';
    ```

    - because `2ebdf4a2a` moved the read of the flames there with its report.
      - because the documents asked for this import. Standard 06 said « every
        component calls a function that module exports », and the lint answered an
        import of Sentry with « Call the adapter there instead ».

**Trigger.** In `apps/pragma`, `pnpm exec vitest related site/src/observability/error-reporting.adapter.ts --run --project core --project core-ungated`

## Root cause of occurrence

*Thought a module that meets a failure calls the reporting itself, actually it
only has to say the failure, and start-up connects who reports.* (Method)

The standard and the lint quoted above said the first half. `onStorageFailure`, in
the same folder, already did the second.

## Detection failure causes

- **Lint:** it sent the author to the import.
- **The push of `2ebdf4a2a`:** it changed the band, so it owed those tests. The price fell on the next line of the adapter.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | 121 files |
| A listener with a default that does nothing | ours, the first prototype | 28 files, and a forgotten connection stays silent. Refused |
| A required listener, and one call at start-up whose fields are all required | ours, on the model of `onStorageFailure` | 29 files for the band alone, 14 once the four other modules follow. **Shipped** |
| Refuse by lint the import of a reporting adapter outside `observability/` | ours, prototype of an earlier round | It refused 36 modules in five applications, 35 without this one. Not built |
| Report every failed read in one place, on the query cache | [TkDodo, who maintains TanStack Query](https://tkdodo.eu/blog/react-query-error-handling) | Not tried. It would report every read, where the band reports this one alone |

## Countermeasure

`startBandCollections` takes the listener as a required parameter. The song
picker, the note of an entry, the queue of takes and the recording sheet tell
their failure through `told-failures.setup.ts`, and import nothing of the
reporting. What reaches Sentry is the same.

## Eradication

The instruction that asked for the import is gone. Standard 06 and the message of
the lint now ask for the told failure, with Pragma as the example. A report left
out at start-up does not compile. The next author can still write the import by
hand, because no rule refuses it, so this entry stays open.

**Reference:** the commits that add this file and `told-failures.setup.ts`.

```diff
- import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
+ import { tellEntryNoteUnsaved } from '../../lib/told-failures.setup';
```

**Success check.** On 2027-01-14, in `apps/pragma`,
`pnpm exec vitest related site/src/observability/error-reporting.adapter.ts --run --project core --project core-ungated`,
and read « Test Files ». 121 before, 14 today, 14 or less expected.

| Way | Run | Result |
| --- | --- | --- |
| The report of the flames left out at start-up | `pnpm --filter @borso-app/pragma run typecheck`, TS2741 | refused |
| The listener left out where the lists open | `pnpm --filter @borso-app/pragma run typecheck`, TS2554 | refused |
| A told failure left out at start-up | `pnpm --filter @borso-app/pragma run typecheck`, TS2741 | refused |
| The call at start-up removed | `pnpm exec vitest run --project core-ungated site/src/observability`, 5 tests of 5 fail | refused |
| The adapter imported again by a module every screen loads | `pnpm exec oxlint --type-aware` accepts that import | passes |
| The same import in the seven other applications | `git grep -l "error-reporting.adapter'" -- apps`, 17 files in Borsouvertures, 9 or fewer in each other one | passes |
