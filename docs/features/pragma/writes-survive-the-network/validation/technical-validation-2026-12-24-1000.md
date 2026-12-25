# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: 5ddf84466c623a11d024e99bebecd50616779dcf
- Run at: 2026-12-24T10:39:46Z
- Round: 2
- Reviewed: f9fd4cd76015aa7ecb20b8b440eb71837e77fa6d
- Touched workspaces: `@borso-app/pragma`, its site only

The previous report (08:17) is a round 1 that failed, so this round reads the diff since `ce024bd1f8f7ca4c270244c4c0bd71f498bfdb91`. That is one commit, `6815c49e6`, and a merge of `main`. The merge brought only `apps/mois-des-darons` and its documents, and no conflict resolution, so it is left out. The other rows of the spec stand in the earlier reports.

4 claims routed to /visual-validation; out of scope for this report. They are the pinned headers that scroll away on a phone held sideways, the smaller practice header on a short phone, the public pages clear of the notch, and a drag that starts on an inner list. Nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the tests run, and the file restored. "Probe" means a temporary test over the real `query-client.setup`, `outbox` and query hooks, with a stubbed `fetch` and fake timers. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 11 | The first answer is shown "with the texts and numbers of the changes that wait", on the rows they change and on no other | S/lib/kept-changes-over-read.core.ts:10 | `? identifiers.every((identifier) => fields.includes(identifier))` compares the pair without its order. A transition note is directed: `uniqueIndex('transition_comment_ordered_pair').on(table.songAId, table.songBId)` in `transitions.schema.ts`. **Failing case:** the server holds a note from A to B and another from B to A. `PUT /api/transition-comments/A/B` with `{"comment":"new A to B"}` waits, and the notes are read for the first time. Probe: both notes read `new A to B`. The note from B to A, `old B to A`, comes back only after the write is answered and the list read again. By the same line, a waiting `DELETE` of A to B hides both. The setlist and the transition sheet read this list (S/components/organisms/SetlistEditor.tsx:88, TransitionCommentModal.tsx:39). Introduced: this branch, by the fix of A04. Fix size: one file | FAIL (blocking) |
| A02 | 8 | "Once the form is closed, the sentence shows what was typed behind \"Show\"" | S/components/molecules/RefusedChanges.tsx | `{isUnfolded ? <div className={LIST_CLASS}>{lines}</div> : null}`, whatever the length of the text | PASS |
| A03 | 8 | "A change set aside is said to be not saved" | S/components/molecules/refused-change.core.ts:76 | `return canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused';` | PASS |
| A04 | 8 of `december-quality-pass` | A refusal says in which section, and the reason of the server replaces the sentence when there is one | S/components/molecules/RefusedChanges.tsx | `{isReasonTold ? ( <RefusalReason answer={first.refusedWith} /> ) : (` and `{isAlone ? <RefusedChangePlace change={first} /> : null}` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04: the first answer of the gear, the notes and the passkeys ignores the changes that wait | `6815c49e6` S/lib/kept-changes-over-read.core.ts:5. Probe with the case of round 1: the gear shows only `Renamed`, without the deleted `Ampli`. The passkeys are held by the test at kept-changes-over-read.core.test.ts:110. The note that changed shows its new text. The same fix paints the note of the opposite direction, which is the new row A01 | PASS |
| R02 | D04: no test for those three lists | `6815c49e6` S/lib/kept-changes-over-read.core.test.ts:56, 68 and 110. `expect(shown.gear).toEqual([{ id: THIRD, sessionId: SECOND, label: 'Renamed' }]);` (65), `expect(renamed.comments).toEqual([{ ...comments[0], comment: 'New' }, comments[1]]);` (75), and a passkey list left with `{ id: 'b2' }` (113) | PASS |
| R03 | D05: no test holds the second read | `6815c49e6` S/lib/kept-writes.test.tsx:351, `expect(answers).toEqual(['POST', 'GET', 'GET']);` (373) and `expect(reopened.titles()).toEqual(['Old title', 'Strings']);` (374). Two red probes, one without `invalidateQueries` and one without `whenShown`: this test fails in each | PASS |
| R04 | D19 and D23 of the visual report of 08:17, dismissed by the message of `6815c49e6` because the no-scroll rule is set "at 375 by 667 pixels and at 1280 by 720" | The sentence is at `docs/standards/05-frontend-architecture.md:43`, "sheet, a dialog and a form all fit, down and sideways, at 375 by 667 pixels and at 1280 by 720". Both rows are about 568 x 320 to 932 x 430, sideways. The quoted reason is true | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 36 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same 36 files | only English words in test titles and one doc comment | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `kept-changes-over-read.core`, `outbox-reads.setup`, `outbox-rows.core`, `failure-notice.core`, `failure-notice.store`, `refused-change.core`, `RefusedChanges`, `RefusedChangePlace`, `PinnedHeader`, `PracticeHeader` and `PracticeCurrentSong` read in full. The other files, whose change is class names or a few lines, read through their diff | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed ce024bd1f8f7ca4c270244c4c0bd71f498bfdb91 --coverage --reporter=verbose` | 0, 182 files, 1848 tests, coverage 100% | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh ce024bd1f8f7ca4c270244c4c0bd71f498bfdb91 apps/pragma` | 1. Five gated files, 751 mutants killed, 2 survived, 7 with no coverage, score 98.82 under the threshold of 100. All nine are in code this commit adds. `hasRefusalReason` (S/components/molecules/refused-change.core.ts:80) has no unit test, so its seven mutants live. `some` to `every` survives in `selectRefusalSentenceKey` (same file, line 75), where the list holds one item at most. `some` to `every` survives in `isReadingUnsentRow` (S/lib/kept-changes-over-read.core.ts:72), because no test has two changes waiting | FAIL (blocking) |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11: a waiting change shows on its own row and leaves the others, for a note between two songs | "follows a note between two songs, which has an identifier of its own", S/lib/kept-changes-over-read.core.test.ts:68. Its other row is the pair of the first and third songs, never the opposite direction. Same defect as A01 | FAIL (blocking) |
| D02 | 11: the first answer of the songs carries the waiting title to the page of the song | "shows the title that waits on the page of a song first read in the list", S/lib/queries/songs.queries.test.tsx:190, `expect(queryClient.getQueryData(songKeys.byId('song-a'))).toEqual({` with `title: 'New title'` | PASS |
| D03 | 11: a deleted lane leaves the first answer of its sketch | "follows a row inside a record, and the record itself", S/lib/kept-changes-over-read.core.test.ts:117, `expect(shown).toEqual({ sketch: { id: FIRST, name: 'New', lanes: [{ id: THIRD }] } });` | PASS |
| D04 | 8: what was typed is behind "Show", and can be read whole | "says as much whatever was typed, and shows the whole text on demand", S/components/organisms/refused-changes.test.tsx:138, ``.toBe(`${REFUSED} Tasks`)`` (142) and `expect(readUnfolded()).toContain(typed);` (143) | PASS |
| D05 | 8: a change set aside is said to be not saved, and a refused one refused | "says %s", S/components/molecules/refused-change.core.test.ts:44, `expect(selectRefusalSentenceKey(refused)).toBe(key);` | PASS |
| D06 | Plan, line 13 of the last list: the page of a song whose creation waits or was refused does not say it was deleted | The two decisions have unit tests, `isReadingUnsentRow` and `isUntoldOnScreen`. Nothing holds their use. **Failing case:** red probe, `!isRowUnsent` taken out of S/lib/outbox-reads.setup.ts:58, then the refusals taken out of S/lib/failure-notice.store.ts:113. All 2947 tests of `lib`, `routes/catalog` and `components/organisms` pass each time. With both out, a song added with an answer after 3.5 s says `common.readGone` again. The code itself works: in the probe, no such sentence in 12 s, whether the song is accepted or refused | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git show 6815c49e6 --stat` lists only `site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- A01 and D01 — One defect. While a transition note from A to B waits, the first read of the notes also paints it over the note from B to A, because the pair is compared without its order.
- C03 — The mutation gate fails on three functions this commit adds, with nine mutants alive. CI runs the same gate.

## Non-blocking findings

- D06 — No test holds the wiring that keeps the page of a new song from saying it was deleted.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete on D06. No behaviour says what the page of a row shows while its creation waits or once it was refused, and only the plan does. Should behaviour 8 or 11 say it?
- The message of `6815c49e6` says "A waiting change now applies to every shape of list read for the first time". A01 is the case where it applies to one row too many.

## Verdict: FAIL
