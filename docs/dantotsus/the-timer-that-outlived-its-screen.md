---
date: 2026-12-26
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#327'
fix-commits: [30240af83, self]
eradication-level: 2
eradication-paths: [lint-rules/no-state-set-from-timer.js, packages/shared/settled-value/settled-value.hook.ts, .oxlintrc.json]
time-to-detect: 42 days
tags: [react, frontend, testing, pragma, ci]
zone: apps/pragma/site/src/components/organisms/InspirationForm.tsx
recurs: none (the knowledge entry a-debounce-that-outlives-its-test-file held this wall since PR #235, and no dantotsu did)
---

# The timer that outlived its screen

## User impact

The `full-suite` run of `127b2139a`, the merge of PR #597, was red on `main` with every test passing (measured, [run 51980739745](https://github.com/hugoleborso/borso.fr/actions/runs/51980739745), job `app (pragma)`).

| | Seen | Expected |
| --- | --- | --- |
| `full-suite` on `main` | 7,131 tests passed, then `ReferenceError: window is not defined`, and the job failed | Green |
| A member who closes a search field within its delay | A search nobody reads leaves the phone | Nothing is sent |
| A Talos row that leaves the screen under a finger held on it | Its action sheet opens (measured in a test) | Nothing opens |

## Causal chain

- `full-suite` failed on `main`.
  - A timer called a React state setter after vitest had removed the page of its test file.
    - `InspirationForm` waits 400 ms before it searches, and its test ended first. The faulty lines, from PR #327:

      ```tsx
      const publishSearchedTitle = useMemo(
        () => debounce((title: string) => setSearchedTitle(title), SEARCH_DEBOUNCE_MS),
        [],
      );
      ```

      - PR #327 copied the shape the other search fields had. PR #235 had met the same error on one of them in October, had faked the timers of that one test file, and had written a knowledge entry that called the five other fields safe because their tests did not type without waiting.
        - The entry spoke of the tests it had read, and `InspirationForm` came sixteen days later.
    - The blueprint for a hook with a timer, `useTimedOffer`, set state from its timer too, and said the timer "has no lifecycle of its own to synchronise". Talos's search followed it.

## Root cause of occurrence

*Thought a timer started by a component ends with it, or does no harm after it, actually `setTimeout` knows nothing of React, and a state setter called after the page is gone reads `window`.*

[React's page on `useEffect`](https://react.dev/reference/react/useEffect) puts the end of a timer in the cleanup a component returns. The repository bans the effect, and the blueprint named no other place for it.

## Detection failure causes

- **Linter:** two rules look at timers and refs, and none asked what a timer's callback calls.
- **Local validation and the pull request's CI:** the failure needs the test file to end inside the 400 ms, so it shows under load and hides alone. PR #597 was green.
- **Review:** the diff of PR #327 looked like its neighbours.
- **Knowledge:** the entry prints on the error, after the defect.

## Countermeasure

PR #603 moved the eight search fields to one settled value, whose timer is cleared when its last reader leaves. Its tests hold that no timer is left after an unmount.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file, in the kaizen pull request of PR #603.

`useSettledValue` is now one hook in `@borso/shared`, in place of the copies of Pragma and Talos. The undo notice and the copy message of Pragma and the refused play of Archipel, which had the same defect, hold their value in it. `borso/no-state-set-from-timer` refuses a `setTimeout` or a `debounce` whose callback calls a state setter, in every site. The blueprint now sends such a timer to the hook.

```diff
-      pendingTimer.current = setTimeout(() => {
-        pendingTimer.current = undefined;
-        setOffered(null);
-      }, durationMs);
+      settleNow(value);
+      settleLater(null);
```

**Proof it can fail:** the four former versions, put back under `apps/pragma/site/src`, are each refused:

```
a.tsx:72:11: error borso(no-state-set-from-timer): This timer sets React state, and it outlives its component
b.hook.ts:24:30: error borso(no-state-set-from-timer): …
c.hook.ts:29:30: error borso(no-state-set-from-timer): …
d.hook.ts:55:11: error borso(no-state-set-from-timer): …
```

The three new tests fail on the former hooks, with one timer left in Pragma and Archipel and one long press fired in Talos.

**Limit:** the rule reads the callback, not the functions it calls. The long press of Talos sets state through a helper. Its timer now does nothing once the row has left the page, held by a test.

**Library considered:** `usehooks-ts` 3.1.1 and `use-debounce` 10.1.3, both read in their npm package. Each cancels its debounce when the component unmounts, through an effect of its own. `useTimedOffer` and `useRefusedSend` need a value that settles, not a debounced call, and the store that does it is 38 lines this repository already had, so neither replaces it.

**Similar instances:** `grep -rnE "setTimeout\(|setInterval\(|debounce\(" apps/*/site/src`, each read or passed by the rule. What is left calls out of React or a store with listeners, which does nothing once nobody listens, apart from the slider of Mois des darons (`slider-play.hook.ts`), whose `setInterval` sets state and is cleared when its element leaves, held by a test.
