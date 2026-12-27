---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#568'
fix-commits: [613c02cac, self]
eradication-level: 4
eradication-paths: [apps/mois-des-darons/site/src/lib/queries/boards.queries.ts, apps/mois-des-darons/site/src/lib/queries/account.queries.ts, apps/mois-des-darons/site/src/components/organisms/AssistantConnections.tsx, apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx, apps/mois-des-darons/site/src/routes/MePage.test.tsx]
time-to-detect: 3 days
tags: [mois-des-darons, tanstack-query, mutations, react]
zone: apps/mois-des-darons/site/src/lib/queries
recurs: none (no entry covers a callback that outlives its form)
---

# The late answer that closed someone else's sheet

## User impact

On a slow network a daron sent a proposal, closed its sheet, and began another.

| | Seen | Expected |
| --- | --- | --- |
| The first proposal is answered | The second sheet closes and its text is lost | The second sheet stays |
| The same with a new board (test of this sweep) | The board they had left opens by itself | The list stays, with the board in it |
| The same with the goal (test of this sweep) | The sheet reopened to type a goal closes | It stays |

The first row was measured by the visual validator of PR #606 (row D1), with the answer held.

## Causal chain

- The sheet being typed in closed.
  - Why? `onProposed` ran and closed the sheet of the page.
    - Why? The answer belonged to the form of the first sheet, already gone, and its callback still ran.
      - Why? The callback was given to the hook, which keeps it in the options of the mutation.

        ```ts
        export function useCreateBoard(onCreated: (boardId: string) => void) { // ❌ outlives the form
        ```

## Root cause of occurrence

*Thought a callback given by a form stops with that form. Actually only the one passed to `mutate` does, and the one passed to `useMutation` runs whatever happened to the component.*

The [mutations guide](https://tanstack.com/query/latest/docs/framework/react/guides/mutations) says of the callbacks of `mutate`:

> Please keep in mind that those additional callbacks won't run if your component unmounts before the mutation finishes.

In `mutationObserver.ts` of the installed 5.108.7, those callbacks run under `if (mutateOptions && this.hasListeners())`. Those of the hook have no such condition.

## Detection failure causes

- **Typing and linter:** both places take the same function.
- **Local and CI:** each form had a test of its answer, and in each the answer came before anything else was pressed.
- **Review:** the code reads the same with the callback in either place.

## Countermeasure

The hook writes the cache, and the form passes to `mutate` what concerns its own sheet. The question before an assistant is disconnected has no callback any more: it shows while the list holds that assistant.

## Eradication

**Type:** detection (level 4)

**Reference:** the commit adding this file, after [`613c02cac`](https://github.com/hugoleborso/borso.fr/commit/613c02cacb8449e3d361268a51b677e661119b1c) for the proposal.

```diff
-export function useCreateBoard(onCreated: (boardId: string) => void) {
+export function useCreateBoard() {
```

These hooks take no callback, so their callers cannot make the mistake. A new hook still can, which is why this is level 4.

**Proof it can fail:** with the site code of this commit reverted, the tests of the board and of the goal fail:

```
FAIL BoardsPage > stays on the list when the creation of a closed sheet answers late
FAIL the page of a member > keeps the goal being typed when the answer of a closed sheet arrives
```

**Similar instances:** `git grep -nE "export function use[A-Z]\w*\([^)]*on[A-Z]\w+: \(" -- apps` finds four more mutations, all in this application. `useSignUp` and `useSignOut` must run after their form is gone, because the answer replaces the page. `useDecideVersion` keeps its failure for the page on purpose. `useCastVote` only sets the state of its own panel, which does nothing once it is gone.
