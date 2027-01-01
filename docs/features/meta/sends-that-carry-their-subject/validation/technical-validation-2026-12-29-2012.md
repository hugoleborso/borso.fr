# Technical validation — A screen shows the failure and the wait of the send it is about

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-29T20:25:00+00:00
- Round: 1
- Reviewed: 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/talos

The branch carries other specs. This report reads the files of `76c418258`, the one commit that implements this spec. `4ea5ca4fc` also touches the three apps, for another spec. The branch merged `main` in `385ad39d3`, above the base.

The spec is in the short form, so A and D come from *Behaviours*, and A also from *Decided while building*. 1 claim routed to /visual-validation; out of scope for this report. Paths under `components/organisms/`, `lib/` and `routes/` are relative to `apps/<app>/site/src/`. LLL is last-loop-lepin, MDD is mois-des-darons.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1, 2 | The question shows the failure of its own proposal only | MDD components/organisms/ProposeTaskForm.tsx:50, :80 | `const doubtedSend = useSendOf(doubt?.proposal ?? null);` then `failure={doubtedSend.failure}` | PASS |
| A02 | 3, Decided | The proposal object is compared, never its title | MDD lib/queries/tasks.queries.ts:87 | `predicate: ({ state }) => state.variables === proposal,` | PASS |
| A03 | 4 | Each card waits for its own decision | Talos components/organisms/PendingProposalList.tsx:72 | `isWriting={slugsBeingDecided.has(proposal.slug)}` | PASS |
| A04 | 5 | Each learning sheet waits for its own decision | Talos components/organisms/LearningEntries.tsx:90 | `isWriting={slugsBeingWritten.has(opened.slug)}` | PASS |
| A05 | 6, 8 | A tile is held by the punch of its runner alone | LLL components/organisms/PunchPanel.tsx:287 | `disabled={runnersBeingMarked.has(runner.slug)}` | PASS |
| A06 | 7 | The keypad is held for the runner being punched alone | LLL components/organisms/BibKeypad.tsx:73-76 | `!match.tile.isPunched && !runnersBeingMarked.has(match.tile.entry.runner.slug)` | PASS |
| A07 | 9 | A passage holds the tile at its station alone | LLL lib/queries/passages.queries.ts:60 | `passages.filter((passage) => passage?.stationId === stationId)` | PASS |
| A08 | 10 | Only the punch being cancelled is held | LLL components/organisms/CorrectionPanel.tsx:192 | `disabled={punchesBeingCancelled.has(punch.id)}` | PASS |
| A09 | 11 | Only the runner being recorded out or reinstated is held | LLL components/organisms/DidNotFinishPanel.tsx:131, :152, :185 | `disabled={runnersChangingStanding.has(entry.runner.slug)}` on the three buttons; both mutations declare `mutationKey: punchKeys.standingChange()` | PASS |
| A10 | 12 | Only the entry being marked is held | LLL components/organisms/RegistrationsPanel.tsx:238 | `disabled={requestsBeingActedOn.has(row.requestId)}` | PASS |
| A11 | 12 | A refusal opens on the name of its runner | LLL components/organisms/AdminFailure.tsx:29 | `failure.about === undefined ? reason : t('admin.failure-about', { name, reason })`, with `"{{name}} · {{reason}}"` in both locales | PASS |
| A12 | 13 | A password never shows under another member | MDD components/organisms/TeamPanel.tsx:59 | `key={opened.id}` | PASS |
| A13 | 14 | The alert leaves when the title is edited | MDD components/organisms/ProposeTaskForm.tsx:130 | `isProposalTyped(proposeTask.variables, values) ? proposeTask.error : null` | PASS |
| A14 | 15, Decided | Earlier results leave, and the spinner shows | Talos lib/queries/brain.queries.ts:15-25, components/organisms/BrainSearch.tsx:89 | `placeholderData: keepPreviousData` is gone from `useBrainSearch`; `isSearchable && searchHits.isPending ? <Spinner …/>` | PASS |
| A15 | Decided | `useMutationState` is called where the mutation is declared, with no helper of ours | the five query modules of the diff | Each hook sits beside its `useMutation`. The installed 5.108.7 builds its snapshot from the options of each render, so a changed subject is read at once | PASS |
| A16 | Decided | `isAttemptOf` of the entrance form stays | MDD components/organisms/EntranceForm.tsx:62 | `isAttemptOf(attempt.variables, values) ? attempt.error : null`, not in the diff | PASS |
| A17 | Decided | A refused registration joins the walk of `pnpm screens` | LLL apps/last-loop-lepin/test/screens/screen-walk.ts:701 | `'registrations refused'`, with `data: PRESENT`, which is `['usual', 'extreme']` | PASS |
| A18 | Decided | A long email is condensed, and the counts leave under a long name | LLL components/organisms/RegistrationsPanel.tsx:50, :114 | `long: 'font-display text-[11px] leading-none'` and `<Show when={!isRefusalLong}>` | PASS |
| A19 | Decided | A cancelled decision holds the learning and leaves the proposal card free | Talos LearningEntries.tsx:43, PendingProposalList.tsx:34 | `useProposalsBeingWritten()` reads every write; `useProposalsBeingWritten(proposalKeys.decision())` reads decisions only | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, "a row, a card or a question whose subject can change while a write is in flight reads the send of that subject" | changed source files read | Each row, card and question of the diff reads a `useMutationState` hook. `PunchTimeField` keeps `correctPunch.isPending` (CorrectionPanel.tsx:99) and owns one mutation per punch | PASS |
| B02 | Standards checklist, the other `reviewer` bullets | changed source files read, against the `organism-mutation-panel` and `query-module` blueprints | No finding. The blueprint text of PunchPanel.tsx says how a tile reads its own write | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` on the query modules and the core file; the diff read for `as` | No match, and only `as const` in the diff | PASS |
| B04 | `CLAUDE.md`, "Verify before asserting" | The failure quoted in the dantotsu was replayed | `docs/dantotsus/the-send-read-without-its-subject.md` quotes `expected [ Array(1) ] to deeply equal [ StringContaining "Alice", …(1) ]`. The same line planted back in PunchPanel.tsx prints `expected [ 'Alice' ] to deeply equal [ 'Alice', 'Bruno' ]`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

`scripts/pre-push-passed.sh 58dec01fcf8205155ccf5836c61ff30b431e70f3` printed `tests-last-loop-lepin`, `tests-mois-des-darons`, `tests-talos`, `oxlint`, the three typechecks and `tooling`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | core: `tests-last-loop-lepin` printed by pre-push. Also run here: `sends-in-flight`, `RegistrationsPanel` and `admin-errors.core`, 71 tests passed | not captured, piped to `tail` | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --coverage --reporter=verbose`, in full because its lockfile entry lost `@sentry/react`. It ran `TasksPage.test.tsx`; coverage 100 % | 0 | PASS |
| C03 | @borso-app/talos | core: `tests-talos` printed by pre-push. Also run here: `BrainSearch`, `LearningList` and `ProposalBoard`, 21 tests passed | not captured, piped to `tail` | PASS |
| C04 | the three apps | e2e: not run: this spec changes no `api/` or `domain/` file. `4ea5ca4fc` changes `api/` for another spec | n/a | PASS |
| C05 | the three apps | every `*.utils.ts` has a sibling `*.utils.test.ts` (loop over `find`) | no file missing | PASS |

## D. Test coverage of spec

"Red" means that I planted the old reading back, or a wrong one, and saw the named test fail. Every file was restored.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. No alert from an earlier proposal | `leaves the failure of an earlier proposal out of the question`, MDD routes/TasksPage.test.tsx:463, `expect(sheet.queryByRole('alert')).toBeNull()` :471. Red | PASS |
| D02 | 2. The refusal shows in the question | `says in the sheet that the insisted proposal did not go through`, TasksPage.test.tsx:495, `expect(await sheet.findByRole('alert')).toBeTruthy()` :499. Not planted | PASS |
| D03 | 3. Same title after a closed question | `leaves the refusal of a closed question out of the next one, even for the same title`, TasksPage.test.tsx:511, `queryByRole('alert')).toBeNull()` :519. Red when matched on the title | PASS |
| D04 | 4. The others stay free | `holds each card until its own decision is answered, whatever was decided after it`, Talos ProposalBoard.test.tsx:268, `toEqual(['true', 'true', 'false'])`, third value | PASS |
| D05 | 4. The first stays held after a second | same test, first value. Red: `[ 'false', 'true', 'false' ]` | PASS |
| D06 | 5. The sheet of another learning is free | `holds the sheet of the learning being decided, and leaves the sheet of another one free`, Talos LearningList.test.tsx:255, `expect(isAcceptHeld('Lire le lieu')).toBe(false)`. Red | PASS |
| D07 | 5. The sheet of the one being decided is held | same test, `expect(isAcceptHeld('Le scan calcule la reprise')).toBe(true)` | PASS |
| D08 | 6. A second tile is punched, both are sent | `punches a second runner tapped while the first is being punched`, LLL sends-in-flight.test.tsx, `expect(listRunnersSent()).toEqual(['Alice', 'Bruno'])`. Red | PASS |
| D09 | 7. A second bib is punched on the keypad | `punches a second bib typed on the keypad while the first is being punched`, same assertion. Red | PASS |
| D10 | 8. Held until his own answer | `holds the first runner until his own answer, even once the second is answered`, `toEqual([true, false])`. Red | PASS |
| D11 | 9. Held at one station alone | `holds a runner whose passage is being recorded at that station alone`, `toBe(true)` at `col`, then `toBe(false)` at `lac`. Red | PASS |
| D12 | 10. The other punches can be cancelled | `leaves the other punches of a runner free while one is being cancelled`, `toEqual([false])`. Red | PASS |
| D13 | 11. The other runners are free, his own buttons are held | `holds the buttons of the runner being $act alone`, three cases, `new Set([true])` for Alice and `new Set([false])` for Bruno. Red on the three | PASS |
| D14 | 12. The other entries are free, its own buttons are held | `holds the registration being marked alone, and names it when it is refused`, `new Set([true])` and `new Set([false])`. Red. It marks a refund; **structural:** paid and withdrawn go through the same `mutationKey: registrationKeys.adminAction()`, registration.queries.ts:243 | PASS |
| D15 | 12. The refusal opens on the name | `says that a refund was not marked, until the next try`, LLL RegistrationsPanel.test.tsx:121, `toBe('Alice Martin · Pas de connexion. Réessaie.')` | PASS |
| D16 | 13. A password stays under its member | `never shows the password given to one member under the name of another`, MDD MePage.test.tsx:231, `queryByText('k7mq2wxp9rtd')).toBeNull()`. Red | PASS |
| D17 | 14. An edited title drops the alert | `leaves the failure of a proposal off the form once another title is typed`, TasksPage.test.tsx:503, `toBeNull()` :508. Red. Also `isProposalTyped`, propose-task-form.core.test.ts:29 | PASS |
| D18 | 15. Earlier results are off the screen | `takes the results of the text before off the screen while the next ones are read`, Talos BrainSearch.test.tsx:48, `queryByText('Semaine')).toBeNull()`. Red | PASS |
| D19 | Decided: a row shows whole under a refusal that carries a long name | routed to /visual-validation. The core tests stay green when the counts line is always shown, so only the `registrations refused` entry of `pnpm screens` can hold it | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does this spec write to a database or keep state in a process? | `git show 76c418258 --name-only -- "*/api/*" "*/domain/*"` lists no file | PASS |
| E02 | `useVoidPunch` (LLL lib/queries/punches.ts:103), two cancellations of one runner now possible at once | Does the rollback of one undo the other on screen? | Read, not replayed. `PUNCHES_WRITE_SCOPE` sends them one after the other, and `keepLaterChanges` (packages/shared/query-cache/later-changes.setup.ts), wired in LLL lib/query-client.setup.ts:16, keeps the later change and reads the list again once all are settled | PASS |
| E03 | `useDecideProposal` (Talos lib/queries/proposals.queries.ts:88), two learnings now decidable at once from their sheets | Same question | Read, not replayed. Same mechanism: `PROPOSALS_WRITE_SCOPE`, and `keepLaterChanges` in Talos lib/query-client.setup.ts | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — The dantotsu quotes a failure message that the test no longer prints.

## Notes

- `ProposalHistorySheet.tsx:50` of Talos still disables every row with `cancelDecision.isPending`. The file is not in the diff, and the sheet closes on the tap, so I found no wrong result to show. Should it read `useProposalsBeingWritten` like the learnings, now that the standard says so?
- `ProposalView.tsx:40` of Talos reads the wait of its own mutations and is keyed by slug. Left and opened again during a decision, would its buttons be free while the card is held? The spec names the cards and the learning sheets only.

## Verdict: PASS
