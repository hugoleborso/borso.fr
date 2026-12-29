---
date: 2026-12-29
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#493'
fix-commits: [self]
eradication-kind: detection
eradication-paths: [apps/last-loop-lepin/site/src/lib/row-send.types.ts, apps/last-loop-lepin/site/src/lib/queries/follows.queries.ts, apps/last-loop-lepin/site/src/components/organisms/follow-stars.hook.ts, apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx, apps/last-loop-lepin/site/src/lib/queries/punches.ts, apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx, apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx, apps/mois-des-darons/site/src/components/organisms/TeamPanel.tsx, apps/mois-des-darons/site/src/lib/queries/tasks.queries.ts, apps/mois-des-darons/site/src/routes/TasksPage.test.tsx, apps/talos/site/src/lib/queries/proposals.queries.ts, apps/talos/site/src/components/organisms/ProposalBoard.test.tsx, apps/talos/site/src/components/organisms/LearningList.test.tsx]
time-to-detect: 14 days
tags: [tanstack-query, mutations, react, last-loop-lepin, mois-des-darons, talos, blueprints]
zone: apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx
recurs: none (the-late-answer-that-closed-someone-elses-sheet is about a callback that outlives its form, and here nothing outlives anything)
---

# Last Loop: one punch sent for two runners tapped one after the other instead of two

## User impact

Every row was measured in a test that holds the answer of the first send. No user reported one.

| | Seen | Expected |
| --- | --- | --- |
| A volunteer taps Bruno while Alice is being punched | One punch is sent, and Bruno's tile does nothing | Two punches |
| A spectator follows Bruno while Alice's star is being saved | Every star is greyed, and Bruno is not followed | Both are followed |
| An organiser cancels a punch, or records a runner out | The buttons of every other row are greyed | Only his own row is |
| The operator opens a learning in Talos while another is being decided | « Accepter » is greyed | It is free |
| The operator decides two proposals in Talos, and the list is read again before the first answer | The first card is free again | It is held until its answer |
| An organiser marks an entry refunded | « Mark refunded » is greyed on every entry | It is greyed on his alone |
| The operator types a new text in the memory search of Talos | The results of the text before stay under it until the answer | They leave |
| A daron's proposal is refused, then his next title looks like a task (found by the review of PR #606, repaired there) | The question opens with « Ça n'a pas marché. Réessaie. » | No alert |
| The network drops while a runner fills the shotgun form of Last Loop | The refresh fails behind the page, and the form disappears | The form stays, with what it holds |

## Causal chain

- Bruno's punch was not sent.
  - His tile was disabled.
    - Every tile read one value, `registerPunch.isPending`, true because Alice's punch was on its way.

      ```tsx
      const isPending = registerPunch.isPending || recordPassage.isPending;
      ```

      - `useMutation` answers for its last send. Which runner it was about sits in another field, `variables`, and no type asks to read it.
        - `PunchPanel` is the blueprint `organism-mutation-panel`, so the next panels were written from a model that reads the wait with no subject.
- The question of Mois des darons opened with an alert.
  - It read `proposeTask.error`, which held the refusal of the proposal before.
    - The line was correct in the form it came from, where the proposal sent is the one on screen. `ba8b07485` reused it for a question about another proposal, inside the same component. The hook is older than the question it now answered for.

- The shotgun form disappeared, and the account page lost its tabs.
  - They read `isSuccess` as « has been read ». It is false once a refresh fails, while the data is still there.

## Root cause of occurrence

*Thought the state React Query gives speaks of what is on the screen, actually
it speaks of the last attempt, a send or a read, whatever it was about.* (Machine)

`mutationObserver.ts` of the installed `@tanstack/query-core` 5.108.7 drops the send before when a new one starts:

```ts
this.#currentMutation?.removeObserver(this)
this.#currentMutation = this.#client.getMutationCache().build(this.#client, this.options)
```

In the author's case the last send is the one on screen, so both readings agree.

## Detection failure causes

- **Typing:** `boolean` and `Error | null` are correct for both readings.
- **Tests:** they held one send at a time. Those of `PunchPanel` replaced the hook with a constant `isPending: false`, so no test could see the wait.
- **Review:** it found the shape four times in the findings of December (measured by one reader on 120 rows), and each repair stayed on its own line.

## Options

Each reader was run on the real library, with the same sends.

| Option | Seen at | Result |
| --- | --- | --- |
| Read the send from the library's cache | [`useMutationState`](https://tanstack.com/query/latest/docs/framework/react/reference/useMutationState) | Right on every case once a failure is matched on the object sent. Matched on its text, it shows the refusal of a form closed before |
| A shared reader of ours over the last send, with its subject | ours | Wrong with two sends in flight. The first is said to be free while it runs, and its refusal is lost |
| One component per subject, each with its own mutation | ours, `PunchTimeField` | Right by construction, read and not replayed here. It does not fit the punch keypad, where one button serves every runner |
| A lint rule refusing a bare `.isPending` or `.error` | ours | Not built. Most reads have one subject, so it would refuse correct code |
| A row's mutation returns `mutateAsync` alone, through one shared type | ours, `RowSend` | Shipped for the row mutations of Last Loop Lepin. The type has one member and no cast. A bare read no longer compiles, on the line of the defect and on each one below |
| Leave as is | | The volunteer's second tap is lost, and the review pays a round for each new case |

## Countermeasure

Each mutation concerned declares a `mutationKey`, and a hook beside it says which subjects are being written. The rows ask it about themselves. A panel opened on one member after another is keyed by the member. The question of Mois des darons asks about the proposal it holds, so the `reset()` that hid the earlier failure is gone. So is `busySlug`, the copy `DidNotFinishPanel` kept by hand.

Each answer to a follow carries the whole list of followed runners. Two answers in the other order would put back the older list, so an answer now changes its own runner alone, and stops a reading of the list that left before it.

## Eradication

Each behaviour has a test that holds two sends, or changes the subject after one. The blueprint shows the reading, and the section « A screen reads the send of what it shows » of `docs/standards/06-data-fetching.md` gives it to the reviewer. In Last Loop Lepin a row mutation returns a `RowSend`, which has no `isPending` and no `error`, so the reading of the defect does not compile. A new mutation that does not declare the type, and the other apps, still pass every gate.

**Reference:** the commit adding this file.

```diff
-  const isPending = registerPunch.isPending || recordPassage.isPending;
+  const runnersBeingMarked = station === null ? runnersBeingPunched : runnersPassing;
-                  disabled={isPending}
+                  disabled={runnersBeingMarked.has(runner.slug)}
```

The old line planted back in `PunchPanel.tsx`:

```
FAIL punches a second runner tapped while the first is being punched
AssertionError: expected [ 'Alice' ] to deeply equal [ 'Alice', 'Bruno' ]
```

The same line under `RowSend`, at `tsc --noEmit`:

```
error TS2339: Property 'isPending' does not exist on type 'RowSend<...>'
```

| Way | Run | Result |
| --- | --- | --- |
| punches a second runner tapped while the first is being punched | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx`. Before, any punch holds every tile | refused |
| holds the first runner until his own answer, even once the second is answered | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx`. Before, only the last punch is known, so the first tile is freed early | refused |
| punches a second bib typed on the keypad while the first is being punched | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/BibKeypad.tsx`. Before, any punch holds every bib of the keypad | refused |
| holds a runner whose passage is being recorded at that station alone | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/lib/queries/passages.queries.ts`. Before, a passage at one station holds the tile at the others | refused |
| leaves the other punches of a runner free while one is being cancelled | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/CorrectionPanel.tsx`. Before, a cancelled punch disables the button of every punch | refused |
| holds the buttons of the runner being $act alone | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/DidNotFinishPanel.tsx`. Before, a runner recorded out holds the buttons of the others | refused |
| holds the registration being marked alone, and names it when it is refused | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/RegistrationsPanel.tsx`. Before, an entry marked refunded holds the same action on the others | refused |
| names it when it is refused | `apps/last-loop-lepin/site/src/components/organisms/sends-in-flight.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/admin-errors.core.ts`. Before, a refused registration does not say whose it is | refused |
| leaves the failure of an earlier proposal out of the question | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx`, planted in `apps/mois-des-darons/site/src/components/organisms/ProposeTaskForm.tsx`. Before, the question shows the refusal of the proposal before | refused |
| leaves the refusal of a closed question out of the next one, even for the same title | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx`, planted in `apps/mois-des-darons/site/src/lib/queries/tasks.queries.ts`. Before, the question shows the refusal of a form closed before, for the same title | refused |
| leaves the failure of a proposal off the form once another title is typed | `apps/mois-des-darons/site/src/routes/TasksPage.test.tsx`, planted in `apps/mois-des-darons/site/src/components/organisms/ProposeTaskForm.tsx`. Before, the form keeps the refusal of the old title once it is edited | refused |
| never shows the password given to one member under the name of another | `apps/mois-des-darons/site/src/routes/MePage.test.tsx`, planted in `apps/mois-des-darons/site/src/components/organisms/TeamPanel.tsx`. Before, the password given to one member shows under the name of another. The open sheet covers the rows, so the test reaches the second row and a finger does not | refused |
| holds each card until its own decision is answered, whatever was decided after it | `apps/talos/site/src/components/organisms/ProposalBoard.test.tsx`, planted in `apps/talos/site/src/components/organisms/PendingProposalList.tsx`. Before, only the last decision is known, so the first proposal card is freed early | refused |
| holds the sheet of the learning being decided, and leaves the sheet of another one free | `apps/talos/site/src/components/organisms/LearningList.test.tsx`, planted in `apps/talos/site/src/components/organisms/LearningEntries.tsx`. Before, any decision holds the sheet of every learning | refused |
| takes the results of the text before off the screen while the next ones are read | `apps/talos/site/src/components/organisms/BrainSearch.test.tsx`, planted in `apps/talos/site/src/lib/queries/brain.queries.ts`. Before, the results of the text before show under the new one | refused |
| opened again on %s while one is being decided, holds its buttons: %s | `apps/talos/site/src/components/organisms/ProposalView.test.tsx`, planted in `apps/talos/site/src/components/organisms/ProposalView.tsx`. Before, the page of a proposal left and opened again was free during its decision | refused |
| holds in the history the decision being %s alone | `apps/talos/site/src/components/organisms/ProposalBoard.test.tsx`, planted in `apps/talos/site/src/components/organisms/ProposalHistorySheet.tsx`. Before, one decision taken back held every row | refused |
| The evaluation of the position before shows on the new one. `DESIGN.md` of Borsouvertures asks for it | `useStockfishEvaluation`, rendered on two positions with the second search held | passes |
| holds in the $place each star until its own answer, and no other | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/RunnerList.tsx`, then in `apps/last-loop-lepin/site/src/components/organisms/RelayRanking.tsx` and `apps/last-loop-lepin/site/src/components/organisms/FollowSheet.tsx`. Before, one star being saved holds every star | refused |
| leaves the star of the runner beside the map free while another one is saved | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/RunnerFocusCard.tsx`. Before, the star beside the map waits for the others | refused |
| holds the star of a runner whose page is opened again while it is saved | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`, planted in `apps/last-loop-lepin/site/src/routes/RunnerProfilePage.tsx`. Before, the star of a page left and opened again is free during its send | refused |
| keeps both runners when two follows are answered in $order | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`, planted in `apps/last-loop-lepin/site/src/lib/queries/follows.queries.ts`. Before, the older list replaces the newer one | refused |
| keeps a follow answered before a reading of the list that left first | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`, planted in `apps/last-loop-lepin/site/src/lib/queries/follows.queries.ts`. Before, the older reading takes the follow off the list | refused |
| says that a follow failed even when another one left after it, until the next try | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/follow-stars.hook.ts`. Before, only the last follow can say that it failed | refused |
| names every runner whose follow failed | `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`. Before, the message named nobody | refused |
| `registerPunch.isPending \|\| recordPassage.isPending`, the line of the defect, for every tile | `tsc --noEmit` in `apps/last-loop-lepin`, planted in `apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx`. TS2339 | refused |
| A bare `isPending` or `error` of a punch cancelled, a passage deleted, a runner recorded out or caught up, an entry marked paid, a follow | `tsc --noEmit` in `apps/last-loop-lepin`, planted in each panel. TS2339 each time | refused |
| keeps what a runner has typed in the shotgun form | `apps/last-loop-lepin/site/src/routes/failed-refresh.test.tsx`, planted in `apps/last-loop-lepin/site/src/routes/ShotgunPage.tsx`. Before, a failed refresh emptied the page | refused |
| A new screen reads `isPending` for a list, from a mutation that does not declare `RowSend` | `oxlint --type-aware apps/last-loop-lepin/site/src/components/organisms/CorrectionPanel.tsx`, on the file before this change | passes |
