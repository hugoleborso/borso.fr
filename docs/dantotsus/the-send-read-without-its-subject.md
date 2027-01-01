---
date: 2026-12-31
introduced-at: implementation
detected-at: review
severity: medium
related-pr: none (the lock came with the first screens of Last Loop in a387b4985, 2026-05-12)
fix-commits: [self]
eradication-kind: check
eradication-paths: [packages/shared/query-cache/row-mutation.hook.ts, packages/shared/query-cache/row-mutation.core.ts, lint-rules/row-waits-for-itself.js, lint-rules/no-hand-kept-wait.js, lint-rules/wait-names-a-given-row.js, .oxlintrc.json]
time-to-detect: 231 days
tags: [tanstack-query, mutations, react, last-loop-lepin, mois-des-darons, pragma, talos, blueprints]
zone: apps/last-loop-lepin/site/src/components/organisms/PunchPanel.tsx
recurs: none (the-late-answer-that-closed-someone-elses-sheet is about a callback that outlives its form, and here nothing outlives anything)
---

# Last Loop: one punch sent for two runners tapped one after the other instead of two

## User impact

The first row was replayed in Chrome at 375 px on the code of `main`, with the
answer of the server held for 3 seconds. The others were measured in tests that
hold the answer of the first send. No user reported one: the 173 punches of the
race of 16 May 2026 came from the runners' own phones.

| | Seen | Expected |
| --- | --- | --- |
| A volunteer taps Alice, then Bruno 0.5 seconds later | The five tiles left are grey, one punch is sent, and Bruno is not punched | Two punches, and the other tiles stay free |
| A member of Pragma attaches a second setlist to a session while the first leaves | Every setlist is greyed | The first alone is |
| A spectator follows Bruno while Alice's star is being saved | Every star is greyed, and Bruno is not followed | Both are followed |
| An organiser cancels a punch, or records a runner out | The buttons of every other row are greyed | Only his own row is |
| The operator opens a learning in Talos while another is being decided | « Accepter » is greyed | It is free |
| The operator decides two proposals in Talos, and the list is read again before the first answer | The first card is free again | It is held until its answer |
| An organiser marks an entry refunded | « Mark refunded » is greyed on every entry | It is greyed on his alone |
| An organiser creates an edition, and changes its slug while it leaves (found by the check of this entry, on its first repair) | The button is free again, and a second tap creates a second edition | The button waits, and one edition is created |
| The operator types a new text in the memory search of Talos | The results of the text before stay under it until the answer | They leave |
| A daron's proposal is refused, then his next title looks like a task (found by the review of PR #606, repaired there) | The question opens with « Ça n'a pas marché. Réessaie. » | No alert |
| The network drops while a runner fills the shotgun form of Last Loop | The refresh fails behind the page, and the form disappears | The form stays, with what it holds |

## Causal chain

- Bruno's punch was not sent.
  - because his tile was disabled. The six tiles read one value, `isPending`, which does not say which runner is leaving

    ```tsx
    disabled={isPending}
    ```

    - because `registerPunch` is one `useMutation` for the six runners, and its `isPending` speaks of its last send alone

      ```tsx
      const isPending = registerPunch.isPending || recordPassage.isPending;
      ```

      - because the move to React Query of `fcc8e1c30` carried over the lock the panel already had, `disabled={busy !== null}`, and that lock closes every tile as soon as one runner leaves
        - because `busy` has room for one runner. Compared to the runner, it frees Bruno, then his tap erases Alice, and her answer frees him while his own send is on its way

          ```tsx
          const [busy, setBusy] = useState<string | null>(null);
          ```

          - because its author thought a screen has one send in flight at a time

**Trigger.** Two runners cross the line together. The volunteer taps the first,
then the second before the answer for the first. The test « punches a second
runner tapped while the first is being punched » replays it.

The API and React Query were suspected first, and both are cleared. Two punches
posted together answer 201 and 201, because the claim is a key on the edition,
the runner and the loop. React Query runs every mutation in parallel unless it
declares a `scope`, and `useRegisterPunch` declares none.

Two lines beside this one read a state of the library without its subject. The
question of Mois des darons read `proposeTask.error`, which held the refusal of
the proposal before. The shotgun form read `isSuccess`, which is false once a
refresh fails while the data is still there. Both are repaired, and held by the
tests of the table below.

## Root cause of occurrence

*Thought the screen has one send in flight at a time, so one variable holds it
and can close the whole list, actually a send belongs to its runner, and the
screen has as many in flight as runners tapped before the first answer.* (Man)

The belief is inferred from the code its author wrote, because his session can
no longer be read. `string | null` and a `setBusy(null)` that checks nobody are
right with one send alone. Two days later `1d50c4933` keeps
`disabled={busySlug !== null}` and compares the runner three lines below for the
label, so he could name the row and still closed the list.

React Query keeps the same single place. `mutationObserver.ts` of the installed
`@tanstack/query-core` 5.108.7 drops the send before when a new one starts:

```ts
this.#currentMutation?.removeObserver(this)
this.#currentMutation = this.#client.getMutationCache().build(this.#client, this.options)
```

## Detection failure causes

- **Typing:** `isPending` is a boolean, and `disabled` takes any boolean.
- **Tests:** they held one send at a time. Those of `PunchPanel` replaced the hook with a constant `isPending: false`, so no test could see the wait.
- **Visual review of May:** its test race had one runner in race, so no second tile was there to tap.
- **Review:** it found the shape four times in the findings of December (measured by one reader on 120 rows), and each repair stayed on its own line.
- **First eradication of this entry:** the type `RowSend` covered the mutations that declared it, in Last Loop Lepin alone.
- **Second eradication:** `isPendingFor` was a method, so a list could still ask it for every row and close itself on the answer. Its plantings were the spellings already known.
- **Third eradication:** `no-hand-kept-wait` paired a fill and an emptying inside one handler alone, so the `busy` of May emptied in the `onSettled` of `useMutation` passed every gate, and `{ runner }` sent whole kept `isPending`. Bruno was held again in both (measured on two taps).

## Options

Each reader was run on the real library, with the same sends.

| Option | Seen at | Result |
| --- | --- | --- |
| Ask the library for every send in flight, through one shared hook that each row calls with its whole name | [`useMutationState`](https://tanstack.com/query/latest/docs/framework/react/reference/useMutationState) | Kept. Alice then Bruno sends two punches, a double tap on Alice sends one, and the shared name of a race does not compile |
| Keep `busy`, and compare the runner | ours, first shape of `PendingProposalList` in Talos | Bruno is sent, then freed by the answer for Alice. A third tap sends him twice |
| One `useMutation` per tile | ours | The tile of Alice leaves with its list and forgets its send. It does not fit the keypad, where one button serves every runner |
| No wait, the tile is held once shown as punched | ours, the bib keypad | A punch cancelled on the phone beside leaves Alice held for good |
| Ask the same through a method of the mutation, `isPendingFor(row)` | ours, first version of this repair | The screen is right, but `rows.some((row) => send.isPendingFor(row))` compiles, and a view, a guard or a `fieldset` then closes the list |
| A shared type each mutation declares by hand, `RowSend` | ours | A new mutation that does not declare it passes every gate |
| Leave as is | | The volunteer's second tap is lost, and the review pays a round for each new case |

## Countermeasure

`PunchPanel` asks for each runner whether his own punch is leaving, with the race
and the runner. The tapped tile stays green at its place until another filter is
chosen, so no other runner slides under a second tap. Replayed in Chrome on this
code, the same two taps send two punches, answered 201 and 201, and a double tap
on Alice sends one.

A form that sends once waits for its own `isSubmitting`. `CreateEditionForm` asked
the wait of the slug typed in its field, so a new slug freed « Créer l'édition »
during the send. A task picked in a list is another matter: it names another row, so
`DeclareSuccessForm` keeps the wait of the task it shows.

Each answer to a follow carries the whole list of followed runners. Two answers in
the other order would put back the older list, so an answer changes its own runner
alone, and stops a reading of the list that left before it.

## Eradication

Every spelling of « one of my rows is leaving » in the table below is refused, in
every application, at the commit and in CI. The spellings that still pass are listed
under it.

- **The wait is a hook.** The component of a row asks `useIsSending(sends, row)`. `react/rules-of-hooks` refuses a hook in a `some`, a `filter`, a computed view or a handler. The first version was a method, `isPendingFor`, which any `rows.some(...)` could call: six new spellings of the lock passed every gate.
- **The type.** The sites import `useMutation` from `@borso/shared/query-cache/row-mutation`. When the variables name a row, by any text or number they require, the result has no `isPending`, no `status` and no `variables`. The row wants every field that names it. The first version knew `id` and `slug` alone, so `{ bib }` and `{ email }` kept `isPending`. A row sent as a whole object is named by its `id` or its `slug`.
- **The row is given.** `borso/wait-names-a-given-row` refuses a row read from a field or from a state of the same component. A form that sends once waits for its own `isSubmitting`.
- **The import.** `useMutation`, `useMutationState`, `useIsMutating` and `MutationObserver` of the library are refused in a site, with `useTransition`, `useActionState` and `useFormStatus` of React.
- **The list.** `borso/row-waits-for-itself` refuses one value for every row, on the row, in a view of the rows, on the `fieldset` around them and in the guard of a handler. `borso/no-hand-kept-wait` refuses a state filled where a send leaves and emptied by the answer to that send, in the handler or in a callback of its mutation.

`no-hand-kept-wait` reads one file, and follows a send by its name. The same state
still passes when its options are kept in a variable before `useMutation(options)`,
when the callback is a plain argument of a hook or of a prop, when one gesture fills
it and another sends, when it is emptied while drawing on `isSuccess`, and when it is
filled in `mutationFn` or after an `await` in `onMutate`. Each one was planted, and
the rule let it pass.

A whole object that holds no `id` and no `slug` names no row, so its send keeps
`isPending`.

What else stays open is said by hand. A list that waits whole, such as the ticks of one
form, gives its reason on the line, and `content` lists the fields that name no row.
`grep -rn "eslint-disable.*row-waits-for-itself" apps/*/site/src` and
`grep -rn "content: \[" apps/*/site/src/lib` print them. A field wrongly listed in
`content` brings `isPending` back, and the list rule then refuses it on the rows.

**Reference:** the commit adding this file, then the one that made the wait a hook.

```diff
-  const isPending = registerPunch.isPending || recordPassage.isPending;
+export function PunchTile({ tile, place, onMark }: PunchTileProps) {
+  const isBeingMarked = useIsBeingMarked(place, runner.slug);
-                  disabled={isPending}
+      disabled={isTileHeld({ isKeptInPlace: tile.isKeptInPlace, isBeingMarked })}
```

The line of the defect in a new screen, the same with the race alone, then the wait of any row:

```
error TS2339: Property 'isPending' does not exist on type 'RowMutation<...>'.
error TS2741: Property 'runnerSlug' is missing in type '{ editionSlug: string; }'
error react-hooks(rules-of-hooks): React Hook "useIsSending" cannot be called inside a callback.
```

| Way | Run | Result |
| --- | --- | --- |
| has no shared wait to read when the variables name a row | `packages/shared/query-cache/row-mutation.hook.test.ts`. The line of the defect, `registerPunch.isPending`, in a new screen of any site. `tsc` answers TS2339 | refused |
| asks for every field that names the row, and for none that may be empty | `packages/shared/query-cache/row-mutation.hook.test.ts`. `useIsSending(registerPunch.sends, { editionSlug })` on each runner. `tsc` answers TS2741, `runnerSlug` is missing. `{ bib }` and `{ email }` name a row there too | refused |
| leaves out of the row what is said to be content, and never a field that names a row | `packages/shared/query-cache/row-mutation.hook.test.ts`. `content: ['id']` does not compile | refused |
| `const isSending = rows.some((row) => useIsSending(...))`, then one view per row that carries it | `oxlint apps/last-loop-lepin/site/src`, planted in a new organism. `rules-of-hooks` and `row-waits-for-itself` refuse it. With `isPendingFor` it passed | refused |
| a view of the rows computed before they are drawn | `lint-rules/row-waits-for-itself.test.js`. `tiles = rows.map((row) => ({ slug, isHeld: isSending }))` | refused |
| a guard in the gesture of a row | `lint-rules/row-waits-for-itself.test.js`. `if (isSending) return;` before `mutate`, with no `disabled` anywhere | refused |
| a fieldset around the list | `lint-rules/row-waits-for-itself.test.js`. `<fieldset disabled={isSending}>` | refused |
| a wait received from the parent, under another attribute | `lint-rules/row-waits-for-itself.test.js`. `isLocked={isSending}` on each row | refused |
| the whole mutation handed to a row that reads `invite.isPending`, with `{ email }` as variables | `tsc --noEmit` in Talos, planted in a new organism. TS2741, `isPending` is missing in `RowMutation` | refused |
| the last row pressed | `lint-rules/wait-names-a-given-row.test.js`. The row kept in a state at the tap, and its wait put on every row | refused |
| waits for its own send while the slug is rewritten, and creates one edition | `apps/last-loop-lepin/site/src/components/organisms/CreateEditionForm.test.tsx`, planted in `apps/last-loop-lepin/site/src/components/organisms/CreateEditionForm.tsx`. Before, a slug typed during the send freed the button and a second edition was created | refused |
| holds the task being declared until its answer, and leaves another task free | `apps/mois-des-darons/site/src/components/organisms/DeclareSuccessForm.test.tsx`, planted in `apps/mois-des-darons/site/src/components/organisms/DeclareSuccessForm.tsx`. Before, picking another task and coming back freed the button, and the same task was declared twice | refused |
| the field of a form of TanStack Form | `lint-rules/wait-names-a-given-row.test.js`. `useIsSending(create.sends, { slug: values.slug })` | refused |
| holds each row until its own answer, whichever comes first | `packages/shared/query-cache/row-mutation.hook.test.ts`. Before, the second send makes the first one forgotten | refused |
| the send of what the rows share | `lint-rules/row-waits-for-itself.test.js`. The same line, planted in a list whose variables name the page alone | refused |
| a wait handed down by the parent | `lint-rules/row-waits-for-itself.test.js`. `disabled={isBusy}` in a row, with `isBusy` in the props | refused |
| a wait of any row | `lint-rules/row-waits-for-itself.test.js`. One wait asked above the list and put on each row | refused |
| a shared wait beside a fact of the row | `lint-rules/row-waits-for-itself.test.js`. `disabled={row.isPunched \|\| isBusy}` | refused |
| a shared wait named again inside the row | `lint-rules/row-waits-for-itself.test.js`. `const isHeld = bids.length > 0` inside the `.map` | refused |
| the last send under another attribute | `lint-rules/row-waits-for-itself.test.js`. `isLocked={send.isPending}`, for a row known by a bare number | refused |
| the lock of the punch panel | `lint-rules/no-hand-kept-wait.test.js`. `busy` of 12 May, filled at the tap and emptied by the answer. The other spellings of the same state have their case there | refused |
| filled at the tap and emptied where the mutation is declared | `lint-rules/no-hand-kept-wait.test.js`. `busy` emptied in the `onSettled` of `useMutation`, then `isLocked={busy !== null}` on every row. Before, it passed every gate in Talos and in Mois des darons | refused |
| names the row by the id or the slug of a whole object, which is never content | `packages/shared/query-cache/row-mutation.hook.test.ts`. `mutate({ runner })`, then `punch.isPending` in each tile. `tsc` answers TS2741, `isPending` is missing in `RowMutation` | refused |
| `useMutationState({ filters: { status: 'pending' } }).length > 0` on each row | `oxlint apps/talos/site/src`, planted in a new organism. `no-restricted-imports` and `row-waits-for-itself` refuse it | refused |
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
| holds the sheet of the learning being decided, and leaves the sheet of another one free | `apps/talos/site/src/components/organisms/LearningList.test.tsx`, planted in `apps/talos/site/src/components/organisms/LearningSheet.tsx`. Before, any decision holds the sheet of every learning | refused |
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
| keeps what a runner has typed in the shotgun form | `apps/last-loop-lepin/site/src/routes/failed-refresh.test.tsx`, planted in `apps/last-loop-lepin/site/src/routes/ShotgunPage.tsx`. Before, a failed refresh emptied the page | refused |
