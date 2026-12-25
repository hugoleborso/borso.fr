# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: f9fd4cd76015aa7ecb20b8b440eb71837e77fa6d
- Run at: 2026-12-24T12:32:11Z
- Round: 1
- Reviewed: 4d943edea95519318c236ba9fe5c72dd3c012a33
- Touched workspaces: `@borso-app/pragma`, its site only

The previous report (10:00) is a round 2, so this is round 1 on the revision made since `f9fd4cd76`. That is one commit, `1ebe62926`, and a merge of `main`. The merge touches no file of `apps/pragma` and has no conflict resolution, so what it brought is left out. The other rows of the spec stand in the earlier reports.

The commit also changes `screens-fit` and `december-quality-pass`. Their changed claims are checked here too, and the *Spec ref* names them.

6 claims routed to /visual-validation; out of scope for this report. They are the finger that scrolls the vote from the card, the finger that scrolls the closing list from a row, the line that names the next song whole above the stage bar, the several lines of the chart preview, `/app` at 1280 x 720 with one sentence, and the bottom room of a page at computer width. Nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the tests run, and the file restored. "Probe" means a temporary test over the real `query-client.setup`, `outbox`, `useCreateSong` and `SongDetailPage`, with a stubbed `fetch` and fake timers. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 11, sentence added by this commit | "The page of a row whose creation waits, or was refused, never says that the row was deleted", for a song | S/routes/catalog/SongDetailPage.tsx:72, text at S/i18n/en.json:209 | `message={sayWhenGone(songQuery.error, t('catalog.songNotFound'))}`, which reads "This song is no longer in the catalog.", "Ce morceau n'est plus au catalogue." in French. **Failing case 1:** a song is created, `POST /api/songs` answers 400 after 3.5 s while `/catalog/<id>` is open, then the member touches another tab of the page. Probe: the page becomes "The server refused a change. Songs", then "This song is no longer in the catalog." **Failing case 2:** same refusal, the app is closed, and `/catalog/<id>` is opened again while the refusal is still kept. Probe: the same two sentences. The song never was in the catalog. The commit changed the same wording for a session and left the song. `SongScenePage.tsx:65` and `SongEditPage.tsx:131` read the same text. Introduced: the sentence is pre-existing, the claim is this branch's. Fix size: one text, in two languages | FAIL (blocking) |
| A02 | 11 | The same claim, for a session | S/i18n/en.json:694 and fr.json:694 | `"sessionNotFound": "This session cannot be found."` and `"Cette session est introuvable."` | PASS |
| A03 | 11 | The same claim, for a creation that still waits | S/lib/outbox-reads.setup.ts:58 | `if (isFirstRead && !isRowUnsent) return await readBesideKeptChanges(read, context, roots);`. Probe: app closed while the creation of the song waits, page opened again, 30 s read: it says "Loading…", never that the song is gone | PASS |
| A04 | 11 | The first answer carries the texts of the changes that wait, on the rows they change and no other | S/lib/kept-changes-over-read.core.ts:5 | `return JSON.stringify(named) === JSON.stringify(identifiers);`. The order of the fields matches the order of the path in every paired route the site reads: `songAId, songBId` in `transitions.repository.ts`, `memberId, instrumentId` in `mastery.repository.ts`, and `id` put last for `/gear-items/:sessionId/:id` | PASS |
| A05 | 8, and 8 of `december-quality-pass` | A refusal is said once, unfolded too | S/components/molecules/RefusedChangeNotice.tsx:30 | `{isToldAbove ? null : (`, with `isToldAbove={isAlone}` at RefusedChanges.tsx:27 | PASS |
| A06 | 8 of `december-quality-pass` | "When the server gives a reason [...] the reason is said instead" | S/components/molecules/RefusedChanges.tsx:29 | `const isReasonTold = isAlone && hasRefusalReason(first.refusedWith);`, now kept once unfolded | PASS |
| A07 | 8 | "A change set aside is said to be not saved" | S/components/molecules/refused-change.core.ts:78 | `return canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused';` | PASS |
| A08 | 20 of `screens-fit` | "only the grip drags it" | S/components/organisms/VoteProposalRow.tsx:41 | `className="shrink-0 cursor-grab touch-none text-ink-faint"` beside `{...listeners}`, and no `touch-none` on the row | PASS |
| A09 | 33 of `screens-fit` | A finger taken by the scroll of the page gives no points | S/components/organisms/VoteDeck.tsx:157 | `onPointerCancel={dropDrag}`, where `dropDrag` only resets the card | PASS |
| A10 | D22 of the visual report of `december-quality-pass` | The audience page says nothing false of a setlist attached to a practice, or deleted | S/routes/setlists/SetlistAudiencePage.tsx:23 and 47 | `if (setlist.data === undefined && isRecordGone(setlist.error)) {` and `{t('setlist.noConcert')}` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 20 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same 20 files | only English words in test titles, and one renamed import | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `kept-changes-over-read.core`, `refused-change.core`, `RefusedChanges`, `RefusedChangeNotice`, `VoteDeck`, `VoteProposalRow`, `SceneTransport` and `SetlistAudiencePage` read in full. `AppShell`, `SongDetail`, `HomePage` and `SetlistScenePage`, whose change is class names or one wrapper, read through their diff and its surroundings. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed f9fd4cd76015aa7ecb20b8b440eb71837e77fa6d --coverage --reporter=verbose` | 0, 131 files, 1181 tests, coverage 100% | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file of pragma changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh f9fd4cd76015aa7ecb20b8b440eb71837e77fa6d apps/pragma` | 0. Two gated files, 154 mutants, all killed | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11: the page of a refused new song never says it was deleted | "never says that a new song was deleted, once late and %s", S/lib/kept-writes.test.tsx:381. It reads only the failure notice, `said.add(failureNoticeOf(queryClient).readFailedRead());`, over `useSongPreview`. It never renders the page of the song, whose own sentence is the false one. Same defect as A01 | FAIL (blocking) |
| D02 | 11: the one failure notice never says it, once the creation is accepted or refused | Same test, `expect([...said]).toEqual([null]);` (412). Two red probes: without `!isRowUnsent` in `outbox-reads.setup.ts` both cases fail, and without the refusals in `failure-notice.store.ts` the refused case fails | PASS |
| D03 | 11: a waiting note from A to B leaves the note from B to A | "follows a note between two songs, which has an identifier of its own", S/lib/kept-changes-over-read.core.test.ts:68, `expect(renamed.comments).toEqual([{ ...comments[0], comment: 'New' }, ...comments.slice(1)]);` (76), and the deletion at 77. The row `Way back` (72) is the opposite direction | PASS |
| D04 | 8: an unfolded refusal is said once, with its section | "says as much whatever was typed, and shows the whole text on demand", S/components/organisms/refused-changes.test.tsx:138, `expect(unfolded.split(REFUSED)).toHaveLength(2);` and the same for `Tasks`. Red probe with `isToldAbove={false}`: it fails | PASS |
| D05 | 8: a change set aside, a refused one and several | "says %s", S/components/molecules/refused-change.core.test.ts:36, `expect(selectRefusalSentenceKey({ canSendAgain }, isAlone)).toBe(key);` | PASS |
| D06 | 8 of `december-quality-pass`: a reason of the server is told apart from a plain refusal | "holds when the server says that %s", same file, `expect(hasRefusalReason(answer)).toBe(true);`, and "does not hold for %o" | PASS |
| D07 | 20 of `screens-fit`: the grip alone drags | "leaves a finger on a row to the scroll of the list, and drags by the grip alone", S/components/organisms/VoteClosePanel.test.tsx:73, `expect(screen.getByRole('listitem').className).not.toContain('touch-none');` (85) | PASS |
| D08 | 33 of `screens-fit`: a cancelled drag gives no points, a released one does | "gives none when the browser takes the finger to scroll the page", S/components/organisms/VoteDeck.test.tsx, `expect(onScore).not.toHaveBeenCalled();`. Red probe with `endDrag` on the cancel: it fails | PASS |
| D09 | Audience page of a setlist attached to a practice | "says that no concert plays the setlist, never that no session does", S/routes/setlists/SetlistAudiencePage.test.tsx, `expect(screen.queryByText('Attached to no session')).toBeNull();` | PASS |
| D10 | Audience page of a deleted setlist | "says only that the setlist cannot be found once it is deleted", same file, `expect(screen.queryByText('Attached to no concert')).toBeNull();`. Red probe without the check of the 404: it fails | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git show 1ebe62926 --stat` lists only `site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file. The writes the merge brought belong to `mois-des-darons`, validated in its own pull request | PASS |

## Blocking findings

- A01 and D01 — One defect. The page of a new song the server refused says "This song is no longer in the catalog.", after a touch on a tab or at the next opening. The session got a neutral sentence in this commit, the song did not, and the test reads only the failure notice.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The visual report of 10:00 passed its row D22 on the song page, because the page keeps the refused song until something renders it again. The two failing cases of A01 are the touch on a tab and the new opening, which that row does not name.
- When the only refusal is a deletion, "Show" now opens a line with no text and the button that drops the change, because the section and "Delete" are said above. Is that line clear enough without words?

## Verdict: FAIL
