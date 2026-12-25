# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: 5ddf84466c623a11d024e99bebecd50616779dcf
- Run at: 2026-12-24T08:32:00Z
- Round: 1
- Reviewed: ce024bd1f8f7ca4c270244c4c0bd71f498bfdb91
- Touched workspaces: `@borso-app/pragma`, its site only

The previous report (05:57) is a round 2, so this is a round 1 on the revision made since, two commits: `078838cea` and `ce024bd1f`. The other rows of the spec stand in the earlier reports and are left out.

The revision changes two behaviours of this spec. Behaviour 11 gains three sentences about the first read of a list, and behaviour 8 folds a long typed text behind "Show". The revision also changes the layout of the song page, the swipe vote, the stage, the practice header, the ticket and the task form, for `december-quality-pass` and `screens-fit`. 6 claims routed to /visual-validation; out of scope for this report. They are those layout claims, and nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the tests run, and the file restored. "Probe" means a temporary test, over the real `query-client.setup`, `outbox` and query hooks, with a stubbed `fetch` and fake timers. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 11 | "The first read of a list opens at once, even while a change of that list waits" | S/lib/outbox-reads.setup.ts:40 | `const answer = await Promise.resolve(read(context)).finally(stopWatching);` then `return applyKeptChanges(answer, [...seen.values()]);`. Nothing is awaited but the read | PASS |
| A02 | 11 | It "is made again once the server has applied the change", also when the change waits on disk (A02 and D02 of 05:57) | S/lib/outbox-reads.setup.ts:39 and 43 | `const stopWatching = outbox.subscribe(noteWaiting);` sees a change the disk gives back during the read. `Promise.all([whenShown(client, queryKey), outbox.whenNothingWaits(roots)]).then(async () => await client.invalidateQueries(…))` | PASS |
| A03 | 11 | "A change made while that first read is on its way does not leave the list closed" (D03 of 05:57) | S/lib/outbox-reads.setup.ts:64 | `if (type !== 'updated' \|\| !isLeftUnread(state)) return;` then `client.refetchQueries(leftUnread)`, wired at S/lib/query-client.setup.ts:119 for every query on a screen, not for tasks alone | PASS |
| A04 | 11 | "That first answer is shown without the rows whose deletion waits, and with the texts and numbers of the changes that wait" | S/lib/kept-changes-over-read.core.ts:7 | `const isEndingOnRow = segments.length % SEGMENTS_IN_A_NAMED_ROW === 0;`. This guesses the row from the parity of the path, so a path with an odd number of parts names no row. **Failing case:** `DELETE /api/gear-items/<session>/<A>` and `PUT /api/gear-items/<session>/<B>` with `{"name":"Renamed"}` wait, and the gear of that session is opened for the first time. Probe: the screen shows `Ampli` (A, deleted) and `Cable` (B, old name). The same probe shows the old text of a transition note (`PUT /api/transition-comments/:a/:b`) and a removed passkey (`DELETE /api/me/passkeys/:id`, whose answer is also a bare array, returned as is at line 38). All three are right only after the second read. Introduced: this branch, with the sentence it does not meet. Fix size: one file for gear. The notes need the pair `songAId` and `songBId`, and the passkeys the bare array | FAIL (blocking) |
| A05 | 11 | "A row created meanwhile joins the list once the server has it" | S/lib/outbox-reads.setup.ts:44 | `client.invalidateQueries({ queryKey, exact: true })`. Probe: the read leaves, the server saves the new task after 100 ms, the read answers without it after 300 ms. The list ends on `['Old title', 'Strings']` | PASS |
| A06 | 8 | The words typed stand "behind \"Show\" when it is long" | S/components/molecules/refused-change.core.ts:64 | `const LONGEST_TEXT_SHOWN_WHOLE = 24;`, the limit behaviour 8 of `december-quality-pass` gives, and `RefusedChanges.tsx` folds what `isShortEnoughToShow` refuses | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 37 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same 37 files | only English words in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `kept-changes-over-read.core`, `outbox-reads.setup`, `query-client.setup`, `outbox.core`, `outbox.store`, `TasksPage`, `SongDetail`, `SceneStage` and `RefusedChanges` read in full. The other components, whose change is class names, read through their diff | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 5ddf84466c623a11d024e99bebecd50616779dcf --coverage --reporter=verbose` | 0, 161 files, 1752 tests, coverage 100% | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 5ddf84466c623a11d024e99bebecd50616779dcf apps/pragma` | 0, four gated files, 352 mutants killed, 0 survived, score 100 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11: the first read opens at once while a change waits | "is on the first answer of its list, which opens after one read", S/lib/kept-writes.test.tsx:351. The server still holds the change off at `expect(server.tasks.size).toBe(2);` (366), and line 367 reads `expect(app.titles()).toEqual(['New strings']);` | PASS |
| D02 | 11: the same, when the change waits on disk from an earlier opening | "is on a list opened for the first time while it still waits on the disk", S/lib/kept-writes.test.tsx:324, `expect(reopened.titles()).toEqual([]);`. Red probe: it fails when the read stops listening to the outbox | PASS |
| D03 | 11: a change made during the first read does not leave the list closed | "lets the list it is made on open, when the first read of that list was on its way", S/lib/kept-writes.test.tsx:373, `expect(app.titles()).toEqual(['Old title', 'Strings']);`. Red probe: it fails without `readAgainWhenLeftUnread(queryClient)` | PASS |
| D04 | 11: the first answer leaves out deleted rows and carries the texts and numbers that wait | For a path such as `/api/tasks/:id`: S/lib/kept-changes-over-read.core.test.ts:25 and 30, `expect(shown).toEqual({ tasks: [answer.tasks[1]], total: 2 });`. For gear, transition notes and passkeys: none. Line 49 even expects the opposite for a note, "leaves the rows as they are for one that names a pair", with a `DELETE` that waits. Same defect as A04 | FAIL (blocking) |
| D05 | 11: the list is made again once the server has applied the change, and a row created meanwhile joins it | None. **Failing case:** red probe, `client.invalidateQueries(…)` replaced by `undefined` at S/lib/outbox-reads.setup.ts:44. All 1898 tests under `site/src/lib` still pass. They also all pass with `whenShown` removed. With the second read removed, the probe of A05 ends on `['Old title']` while the server holds two tasks. A test held this in the last round. The overlay now gives its expected result without the second read | FAIL (blocking) |
| D06 | 8: a long text is folded behind "Show" | `isShortEnoughToShow`, S/components/molecules/refused-change.core.test.ts:29, `['a long text', [{ ...refusal, typedTexts: ['a'.repeat(25)] }], false]`, and "folds several refusals into one line until the member asks for them", S/components/organisms/refused-changes.test.tsx:131, `press('Show');` | PASS |
| D07 | 11: a screen never counts as zero a list it could not read | "counts no task of anyone on Everyone when the tasks alone could not be read", S/routes/band/TasksPage.test.tsx:93, `expect(screen.queryAllByText('0')).toHaveLength(0)`. Red probe: it fails without `!isListRead` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | The diff since the base lists only `site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- A04 and D04 — One defect. The first answer of the gear of a session, of the transition notes and of the passkeys still shows what the member deleted or changed, because the row is read from the parity of the path.
- D05 — No test holds the second read. Removing it leaves the suite green, and a row created during the first read then never joins the list.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- `readRow` in S/lib/outbox-rows.core.ts already reads which row a change names, pairs included, from the identifiers of its path. Could the first answer use that rule, so there is one instead of two?
- The lanes and clips of a sketch are lists inside `{ sketch: … }`, and `applyKeptChanges` looks only at the top level of an answer. By reading, not measured, a lane whose deletion waits shows on the first read of its sketch. Does "a list" in behaviour 11 cover it?
- The first read of the songs list writes each song into its own detail copy before the waiting changes are applied (S/lib/queries/songs.queries.ts). Does the page of a song renamed while offline show its old title until the second read? Read, not measured.
- A checked box or a chosen assignee held in an array is not carried over the first answer. The spec says "texts and numbers", so this is not a finding. Is it meant?
- `readAgainWhenLeftUnread` carries `@FollowsBlueprint machine-singleton`, and creates no machine. Is that the blueprint it copies?

## Verdict: FAIL
