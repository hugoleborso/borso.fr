---
summary: 'TanStack Query puts a query that failed with no data back to `pending` when it refetches, so a screen that shows a spinner while `isPending` unmounts the form behind it on a retry. A focus refetch follows only `visibilitychange`, and only for stale data.'
triggers:
  paths:
    - 'apps/*/site/src/App.*.test.tsx'
    - 'apps/*/site/src/components/organisms/*.tsx'
---

# A failed first read goes back to pending on retry

Read in `@tanstack/query-core` 5.108.4, `build/modern/query.js`, the reducer
of the `fetch` action. When a fetch starts and the query holds no data, the
state gets `status: "pending"` and `error: null`. A query that already holds
data keeps its status and only turns `fetchStatus` to `fetching`.

So the two failures look alike on screen and differ for the code:

| The read that failed | What `refetch()` does to it |
| --- | --- |
| The first load, no data yet | `isError` turns false and `isPending` turns true |
| A background refetch, data kept | `isError` stays true until it settles, `data` stays |

## How it cost PR #494

`/focus` let Hugo pick focus items even when one of its two reads had
failed. Its full-page spinner rendered on `isPending`. Pressing « Réessayer »
after a failed first load sent the read back to pending, the spinner replaced
the form, and every pick and own title Hugo had made was lost. It took three
fix rounds. The second one passed its test because the test failed a refetch
of a query that already held data, which never goes back to pending. The fix
shows the spinner only for a first load with no error yet
(`errorUpdateCount === 0`, `selectReadsPhase` in
`apps/talos/site/src/components/organisms/focus-choice.core.ts`).

When a test proves a retry keeps what the user typed, make the **first** read
fail, then retry. A test that fails a later refetch does not exercise this case.

## Driving a background refetch from a browser

Read in `build/modern/focusManager.js` and `queryObserver.js`. The focus
manager listens to `visibilitychange` alone, not to window `focus`. It
refetches only when the focus state changes, and only the queries past their
`staleTime` (30 s on talos, `query-client.setup.ts`). So dispatching `focus`,
`online` or a bare `visibilitychange` on a visible page refetches nothing,
which is what two visual-validator runs on PR #494 saw (rows UNVERIFIABLE).
Prove that case in the component test, with `client.refetchQueries()`, rather
than in the browser.
