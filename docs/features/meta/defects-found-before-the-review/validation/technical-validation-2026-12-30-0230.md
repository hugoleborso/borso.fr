# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7
- Run at: 2026-12-30T02:58:00Z
- Round: 1
- Reviewed: 7bb7064ba1f9c4b5650094053410246ef06e8dc7
- Touched workspaces: @borso-app/pragma

0 use cases routed to /visual-validation; out of scope for this report. A refactor that promises an unchanged screen is judged here on its logic, not on its pixels.

The last report, `technical-validation-2026-12-29-2215.md`, passed, so this is a round 1 on the revision made since its `Reviewed:` line. It reads `git diff 6461a2cfb...HEAD -- apps/pragma`, six commits. Two other validators read the other workspaces. Shared modules were opened only where Pragma's answer depends on them.

Only rows 15 and 16 and behaviours 8, 9 and 12 make a claim about Pragma. The other rows stand in the earlier reports or belong to the other validators. The last report has no finding, and no commit message since dismisses one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 15, behaviour 8 | A calculation that combines two facts or orders two amounts, outside a pure file, is refused | .oxlintrc.json:510 | `"borso/conditions-live-in-pure-functions": "error"` for `apps/**/*.{ts,tsx}`. `oxlint apps/pragma` exits 0, and no disable comment names the rule in Pragma | PASS |
| A02 | Behaviour 8 | What each screen of Pragma answers is unchanged | the changed organisms, molecules, atoms, routes and `lib/` | Each moved condition was compared with the expression it replaces, and none differs. Examples: `useAssignMemberInstruments` reads the instruments once before the change instead of inside it, on the same rows. `selectOrderOutcome` keeps `unread` of the entries before `loading` of the setlist | PASS |
| A03 | Behaviour 8 | What each API of Pragma answers is unchanged | apps/pragma/api/src/takes/takes.controller.ts:58, apps/pragma/api/src/songs/song-update.service.ts:42, apps/pragma/api/src/oauth/oauth.service.ts | `context.json({ error: outcome.kind }, CREATION_REFUSED_STATUS[outcome.kind])` keeps 404, 404 and 422. `isMerged: false` on a conflict keeps the wide event field at false | PASS |
| A04 | Row 16, behaviour 9 | A refresh that fails leaves on screen the page already read | apps/pragma/site/src/lib/read-outcome.utils.ts:12, apps/pragma/site/src/routes/vote/VotePage.tsx:59 | `if (missing.length === 0) return 'read';` looks at the data and never at the error. `useConcertVoteState(sessionId, ballotToken, hasRead(ballot))` replaces `ballot.isSuccess`, which stopped the count | PASS |
| A05 | Behaviour 9 | "In every application […] A first reading that fails still shows its error and a way to try again" | apps/pragma/site/src/components/molecules/ReadStatus.tsx:16, apps/pragma/site/src/components/organisms/FailureNotice.tsx:75, apps/pragma/site/src/lib/queries/network-retry.core.ts:16 | The error shows, the way to try again does not. **Failing case, run:** `FindSlotPage` with `GET /api/free-slots` answered 500 on its first reading. The page says « The latest data could not be loaded. Check the connection. » and its only two controls are the links « Sessions » and « Subscribe to the band calendar ». Nothing reads again alone either: for that read `selectNetworkRetryDelay` and `isReadAgainOnReturn` both answer `false`, because `isServerDown && readBandListName(queryKey) !== null` keeps the retry for the lists of the band. A network cut and a band list do retry alone. Introduced: pre-existing, on files this branch does not change | FAIL (blocking) |
| A06 | Behaviour 12 | The offline changes leave in order, keep what was refused, and come back after a reload | apps/pragma/site/src/lib/band/change-runner.setup.ts:252, band-changes.setup.ts:135 and :282, earlier-outbox.setup.ts:81 | `judgeAnswer({ status, body }, { serverErrors, triesBefore, mutations, earlier })` judges an ended session first, as before. `planSendAgain` keeps the key of a change answered 500 and draws a new one otherwise, as before | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "checks the choice between `.core.ts` and `.utils.ts`" | diff read in full | `export function computeRateWaitMs({ lastCallAt, nowMillis, minimumIntervalMs }: RateSlot)` at apps/pragma/api/src/helpers/rate-slot/rate-slot.core.ts:8. It is a helper under `helpers/` that serves the bars and the songs, with no word of the band, so standard 02 names it `.utils.ts`. Introduced: this branch; Fix size: one file, its test and two imports | FAIL (non-blocking) |
| B02 | Standards checklist, every other `reviewer` bullet | The whole diff of `apps/pragma` was read, new files entirely. The unchanged lines of modified files were read only where a changed line depends on them | No finding. No `VOCABULARY.md` or `INVARIANTS.md` of Pragma changed | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep` over the changed files and the added lines | `any` appears in comments and test titles only. No added line asserts a type | PASS |
| B04 | Lint and types | `pnpm exec oxlint apps/pragma`, `pnpm --filter @borso-app/pragma run typecheck` | exit 0, 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7` printed nothing and exited 1, so the tests ran here. The diff changes `pnpm-lock.yaml` and Pragma's dependencies, so the core run has no `--changed`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --coverage --reporter=verbose`: 714 files, 7767 tests, 100 % on the four coverage measures | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7 --reporter=verbose`: 76 files, 1198 tests, `songs.controller.test.ts`, `takes.controller.test.ts` and `oauth.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | 0 missing | PASS |

## D. Test coverage of spec

"Run" means the line was cut, the tests of the folder ran in both core projects, and the file was put back. The same tests pass uncut, 464 of 464.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8. A decision outside a pure file is refused in Pragma | **structural:** .oxlintrc.json:510 sets the rule to `error` for `apps/**/*.{ts,tsx}`. The tests of the rule belong to the tooling validator | PASS |
| D02 | 8. What each screen and API answers is unchanged | Each new pure function has its own test, and the coverage gate holds every one at 100 % (C01). The API answers are held by the back-e2e files of C02 | PASS |
| D03 | 8. After a change, the other reads it makes stale are read again | `judgeReadAgain` is tested at apps/pragma/site/src/lib/band/band-lists.core.test.ts:215, its use is not. **Failing case, run:** the line `void queryClient.invalidateQueries({ predicate: selectReadsJudged('other-read') });` deleted from change-runner.setup.ts:157, and every test of `site/src` still passes. A read outside the band's lists would then stay old after a change, with nothing to say so. The line existed before and this branch rewrote it | FAIL (non-blocking) |
| D04 | 9. A refresh that fails leaves the page on screen | `it('keeps counting the votes after the ballot could not be read again')` at apps/pragma/site/src/routes/vote/VotePage.test.tsx:251, `expect(voteRow()?.textContent).toContain('7')` at :272. Run with `ballot.isSuccess` put back: it fails. The round that can no longer be read stays too, `expect(voteRow()).not.toBeNull()` at :240 | PASS |
| D05 | 9. A first reading that fails shows its error | `it('tells a failed read once, through a retry, until the answer comes')` in FailureNotice.test.tsx, `expect(await screen.findByText(READ_FAILED)).toBeTruthy()` | PASS |
| D06 | 9. And a way to try again | At the opening only: `it('shows the failure when the first batch fails, and retries every read in one batch')` in RequireSession.test.tsx, `expect(raw).toEqual(['POST …'])` at :243. (none found) for a page that reads outside the band's lists, the case of A05 | FAIL (blocking) |
| D07 | 12. The changes leave in order | `it('shows the changes made with no network after a restart, and sends each once in order when it returns')` at apps/pragma/site/src/lib/band/band-changes.test.ts:154, `expect(server.sent.map(({ id, body }) => [id, body])).toEqual([…])`. For the earlier version, `leave once each, in order, under their old key and with the body they had` at earlier-outbox.test.ts:101 | PASS |
| D08 | 12. They keep what the server refused | `it('writes a refused change aside, takes it off the screen and lets the next one leave')` at band-changes.test.ts:291, `expect(phone.refusals.listOf(MEMBER_ID)).toHaveLength(1)`. Run with the key or the rows of a change sent again altered: tests of the same file fail each time | PASS |
| D09 | 12. They come back after a reload | Same test as D07, `await reopen(); expect(phone.listTitles()).toEqual(['Maniac', 'Two'])`. Run with `isRestored` always false, with the notes of the earlier version always forgotten, with the ended session ignored: a test fails each time | PASS |

## E. Scale

The diff adds no `insert`, `update`, `delete`, `onConflict` or `transaction` to Pragma. These are the existing write paths it touches.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `updateSong` (apps/pragma/api/src/songs/song-update.service.ts) | Check-then-write | `didClaimSongWithin` updates the song's row first, so the comparison with what the author saw happens under its lock. `refuses the later order when it waited for the earlier one to be stored` at songs.controller.test.ts:1318 makes two saves overlap and expects a conflict and the first order kept | PASS |
| E02 | `createTake` (apps/pragma/api/src/takes/takes.service.ts), whose refusals the controller now looks up | Same take sent twice | `.onConflictDoNothing()` on the take's key. `keeps one take when two tabs send the same create at the same moment` at takes.controller.test.ts, `Promise.all`, one row | PASS |
| E03 | Authorization code exchange, moved to packages/shared/oauth/oauth-request.adapter.ts:42 | One code, two exchanges | `reserveVerificationValue` claims the code before the exchange, and Pragma passes the same lifetime. `spends a code once when two exchanges race, with no server error` at oauth.controller.test.ts:862 expects 200 and 400, and one grant | PASS |
| E04 | Compositions, inspirations, sketches, notifications, streak reminder, tasks | Import of `recordProductEvent` alone | No write of these services changed | PASS |
| E05 | Rate slots of Deezer and Nominatim | Per-process state | The state existed before. The wait is computed by a pure function with the same result. No sentence of the spec states a rate for the whole application | PASS |

## Blocking findings

- A05 — a Pragma page whose first reading outside the band's lists is answered 500 shows its error and no way to try again, against behaviour 9.
- D06 — no test holds that way to try again. Same cause as A05, one fix for both.

## Non-blocking findings

- B01 — `rate-slot.core.ts` holds a helper with no domain meaning, so its suffix is `.utils.ts`.
- D03 — no test fails when a change stops refreshing the reads outside the band's lists.

## Notes

- A05 depends on how "still" reads. If behaviour 9 only promised to keep the retries that exist, Pragma keeps them and the sentence of the inventory is what to correct, because it says "in every application".
- The spec does not name two changes the shared modules bring to Pragma. The production database client now opens 4 connections at most (`max: FEWER_CONNECTIONS_THAN_ATTEMPTS`, client-options.core.ts:30), where postgres.js used its default. The local socket now fails with 410 on a closed connection, where it stayed silent.
- Can one request of Pragma hold 4 transactions at once and wait for a fifth connection? No such request was looked for, and the local tests run without that limit.
- Mutation was not run, because the session and CI run it.

## Verdict: FAIL
