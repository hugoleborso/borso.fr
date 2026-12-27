# Technical validation — Two members change the source tracks of one song and both changes are kept

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/changes-merged-across-members (reviewed in the worktree `worktree-agent-a270ead45becfb99d`)
- Base: 127b2139a29d0ec3c13322cb0c00bace697931af
- Run at: 2026-12-27T01:19:04Z
- Round: 2
- Reviewed: 3f4e19f5a096adaefd9ffc0129054cdfcfe1577c
- Touched workspaces: @borso-app/pragma

The verdict is PASS. The four blocking findings of round 1 are fixed, each one
checked by a test that ran here, and the first-write tests were seen to fail
with the fix switched off.

This round reads `git diff c1738dabc2cc63f2adc9af16361d5c690ee19110..HEAD`,
the `Reviewed:` line of
[`technical-validation-2026-12-26-2224.md`](./technical-validation-2026-12-26-2224.md).
The other rows of categories A and D stand in that report and are left out
here.

`git rev-list --merges` prints `3f4e19f5a`, which merges `origin/main` above
the reviewed SHA and brings 738 files. The feature's files are the 65 of the
fix commit `2dab8f126`, taken from
`git log --first-parent --no-merges --name-only`. Nine of them are identical to
main at HEAD, because the merge dropped the branch's own layout for main's
(`BottomActions.tsx`, `PinnedHeader.tsx`, `SetlistEditor.tsx`,
`SetlistEntriesList.tsx`, `SetlistLineupGrid.tsx` and its test,
`SetlistViewContent.tsx`, `screens-fit.test.tsx`, `tokens.css`). They are
main's code and are not graded here. The files the merge resolved by hand were
read through `git show --cc`.

The fix commit carries scope round 1 never read: a refused change sent again
now names what the phone holds, the notice names each refused change behind
Show, and the song edit page is headed "Edit". Categories A and D have rows
for them below. The spec is in the short form, and 0 use cases are routed to
/visual-validation in this round; the layout claims of the fix commit
(pages that stay still on a short phone) are the visual validator's.

No finding of round 1 is dismissed in a commit message. The fix commit says it
fixes the non-blocking ones too, so each has a row.

One probe ran in the worktree and was undone: the first-write branch of the
three repositories was switched off, the four first-write tests failed, the
files were copied back and the four passed. `git status --short` prints
nothing. Logs are in the validator's work folder: `core.log`, `e2e.log`,
`lint.log`, `typecheck.log`, `songedit-1.log` to `songedit-5.log`,
`probe-first-write-red.log`, `probe-first-write-green.log`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | The same field of one row, for the poster of a concert announcement: the site names the poster it saw | apps/pragma/site/src/lib/queries/concert-announcement.queries.ts:74, apps/pragma/site/src/lib/queries/concert-change-requests.queries.ts:34 | `const seen = namePosterSeen(announcements.get(sessionId));` then `askBand('saveConcertPoster', about, { sessionId, posterS3Key, ...seen })`, sent as `{ param: { sessionId }, json: poster }`. The server compares it under the claim of the session row: `refuseUnseenChange(seen, changes, stored === undefined ? {} : describeAnnouncement(stored));` at apps/pragma/api/src/concert-registrations/concert-registrations.repository.ts:108 | PASS |
| A02 | Data shape | A body that names nothing seen is applied as it is sent, for a poster kept before its key was | apps/pragma/site/src/lib/queries/change-request-body.core.ts:71 | `const isKeyHeld = held !== undefined && (held.posterS3Key === null) === (held.posterUrl === null);` `return isKeyHeld ? { seen: { posterS3Key: held.posterS3Key } } : {};` | PASS |
| A03 | 15, 17 | A date its author saw in another spelling is the stored moment | apps/pragma/api/src/helpers/persistence/seen-change.core.ts:30 | `if (left instanceof Date \|\| right instanceof Date) return readMoment(left) === readMoment(right);` | PASS |
| A04 | 18 | Each of several refused changes names its thing and what was typed, with no new sentence | apps/pragma/site/src/components/molecules/RefusedChangeNotice.tsx:35 | `<RefusedChangePlace change={change} />` is drawn for every line, and `{typed.join('\n')}` under it. No i18n catalogue is in the fix commit | PASS |
| A05 | 19 (new scope) | A refused change sent again names what the phone holds then | apps/pragma/site/src/lib/band/band-changes.setup.ts:286 | `input: nameWhatIsSeenNow(refused.metadata.input, seeNow && ((input) => seeNow({ mutations, input }, opened.collections))),` The spec says nothing of sending again, so this is code the spec does not name (see Notes) | PASS |
| A06 | 12 | The wide event still says merged and conflict after the outcome moved to a service | apps/pragma/api/src/songs/song-update.service.ts:42, apps/pragma/api/src/songs/songs.service.ts:54 | `if (merge.kind === 'conflict') return merge;` and `import { type SongUpdateOutcome, updateSong } from './song-update.service';` The e2e test of round 1's D15 ran and passed in C02 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C01 (blocking): `SongEditPage.test.tsx` read the screen once before the route had drawn | `2dab8f126` apps/pragma/site/src/routes/catalog/SongEditPage.test.tsx:102, `expect(await screen.findByText('Song page')).toBeTruthy();` Run alone five times with `vitest run --project core site/src/routes/catalog/SongEditPage.test.tsx`: 5 exits 0, 2 tests passed each time. It also passed in the core run of C01 | PASS |
| R02 | A20 (blocking): the site sent a poster with nothing seen | `2dab8f126` apps/pragma/site/src/lib/queries/concert-announcement.queries.ts:59 and :74, and `posterS3Key` in the answer at apps/pragma/api/src/concert-registrations/concert-registrations.core.ts:178. The failing case of round 1 now answers 200 and 409: `describe.each(LIST_CASES)` runs `PATCH /api/concert-registrations/concerts/:sessionId/announcement` on `posterS3Key` (apps/pragma/test/two-changes-to-one-row.test.ts:377), passed in C02 | PASS |
| R03 | D30 (blocking): no test sent two posters | `2dab8f126` `it('refuses the later of two changes of one poster, whichever arrives first, and tells its author')` at apps/pragma/test/two-members.test.ts:413; `body: { error: 'change-conflict', fields: ['posterS3Key'] }` at :424 and `expect(later.status).toBe(409);` at :433. The upload path is held by apps/pragma/site/src/components/organisms/ConcertPublicPagePanel.test.tsx:181, `{ posterS3Key: POSTER_S3_KEY, seen: { posterS3Key: ANNOUNCEMENT.posterS3Key } }` | PASS |
| R04 | B07 (blocking): the rule of `concert-registrations/INVARIANTS.md` was false for the poster | `2dab8f126` The rule is true by R02, and the file adds `- The poster is one of these fields.` with `Held by: test/two-members.test.ts › refuses the later of two changes of one poster, whichever arrives first, and tells its author`, a test that exists and asserts it (R03) | PASS |
| R05 | E07 (blocking): two first writes at once both answered 200 | `2dab8f126` apps/pragma/api/src/transitions/transitions.repository.ts:67, apps/pragma/api/src/mastery/mastery.repository.ts:63 and :182, apps/pragma/api/src/outreach/outreach.repository.ts:31. The first write is `insert … onConflictDoNothing … returning`, and a lost claim reads the winner's row and refuses: `if (first.length > 0) return;` `[stored] = await claimStored();` `refuseUnseenChange(seen, { comment }, stored ?? { comment: null });`. See E01 to E04 | PASS |
| R06 | E08 (blocking): no test fired those first writes at once | `2dab8f126` `it.each(FIRST_WRITE_CASES)('refuses one of two first writes of $route sent at the same moment by members who both saw nothing')` at apps/pragma/test/two-changes-to-one-row.test.ts:619, `Promise.all([write(same.ada), write(same.bob)])`, `expect(answers.map(({ status }) => status).toSorted(byNumber)).toEqual([200, CONFLICT_STATUS]);` at :632. Four routes. With the first-write branch switched off the four fail, and restored the four pass (measured, `probe-first-write-red.log`: `Tests 4 failed`, `probe-first-write-green.log`: `Tests 4 passed`) | PASS |
| R07 | A27 (non-blocking): a date named in another spelling was refused | `2dab8f126` seen-change.core.ts:30; `it('is the stored one in whatever spelling names the same moment')` at apps/pragma/api/src/helpers/persistence/seen-change.core.test.ts:67, `expect(listConflictingFields({ date: '2099-03-01T19:00:00Z' }, written, stored)).toEqual([]);` at :69 | PASS |
| R08 | B03 (non-blocking): five types written by hand | `2dab8f126` `export type SeenValues = Readonly<z.infer<typeof seenValuesSchema>>;` at seen-change.core.ts:8, and the same derivation for `RequestedOrder`, `RequestedInstrumentOrder`, `MemberInstrumentsAssignment` and `SetlistRename`. `pnpm run typecheck` in `apps/pragma` exits 0 | PASS |
| R09 | B04 (non-blocking): a repository answered an outcome it derived | `2dab8f126` `SongUpdateOutcome` and `updateSong` are in the new apps/pragma/api/src/songs/song-update.service.ts:18 and :30. The repository keeps `writeSongWithin`, `didClaimSongWithin` and `runInOneSongUpdateTransaction`, which return rows and a boolean | PASS |
| R10 | B05 (non-blocking): the literal `'seen'` in three files | `2dab8f126` `const SEEN_FIELD = 'seen';` at seen-change.core.ts:10 behind `listWrittenFields`, which `partial-update.utils.ts:5`, `tool-confirmation.core.ts:10` and `setlist-entry.service.ts:180` call. `grep -rn "'seen'" apps/pragma/api/src` finds no other comparison | PASS |
| R11 | D07 (non-blocking): no test refused a change of source tracks and read the notice | `2dab8f126` `it('names the song when a change of its source tracks is refused, with no words of its own')` at apps/pragma/site/src/components/organisms/refused-changes.test.tsx:174; ``expect(alert.textContent).toBe(`${REFUSED} Songs · Naima`);`` at :180 | PASS |
| R12 | E02 to E05 (non-blocking): no test fired two seen changes at once | `2dab8f126` setlists.controller.test.ts:298, instruments.controller.test.ts:327, members.controller.test.ts:249, and `it('refuses one of two changes of one field sent at the same moment, and keeps the other')` at two-changes-to-one-row.test.ts:570 for each of the `LIST_CASES`, each with `Promise.all` and an assertion on `[200, 409]` (`[200, 200]` for the set of a member, which merges). All passed in C02 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 48 .ts and .tsx files of the fix commit that are the branch's own at HEAD>` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z<{\[]'` over the same 48 files | Every hit is prose in a test title or a blueprint description, and `expect.any(String)`. No `any` type and no assertion. `pnpm run typecheck` exits 0 | PASS |
| B03 | Standards checklist: "`reviewer` checks that a rule about rows another request can write, or state another process holds, is held by a primary key or a single conditional write" | read in full, and `docs/standards/11-database.md:145` | `.onConflictDoNothing({ target })` at apps/pragma/api/src/transitions/transitions.repository.ts:70, where `target` is `[songAId, songBId]`, the unique index `transition_comment_ordered_pair` (transitions.schema.ts:16) and not the primary key, which is `id`. The standard says "A uniqueness rule is held by a primary key, never by a unique index", but for one an ADR grants, and `grep -rl transition_comment docs/adr` finds no ADR that grants this one. The index is valid and unique in production (measured, `scripts/db-read.sh` on `pg_index`: `"indisvalid":true,"indisunique":true`), so nothing breaks today. The three other first writes claim a primary key; Introduced: this branch relies on it for the refusal, the index is pre-existing; Fix size: one ADR, or one claim table | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read the seven `INVARIANTS.md` the fix commit changes | Each added rule matches the code read in A01, A05, R05 and E05. No `VOCABULARY.md` is in the fix commit | PASS |
| B05 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" | read each `Held by:` line the fix commit adds against its test | The five titles exist: two-members.test.ts:335 and :413, two-changes-to-one-row.test.ts:619 for mastery, outreach and transitions. Each asserts the status of the refusal its rule names | PASS |
| B06 | Standards checklist: "`reviewer` checks that a repository returns rows, arrays and counts rather than a shape it derived" | read in full | song-update.repository.ts answers `SongRow \| null` and `boolean`. The four upserts answer `void` or the stored body | PASS |
| B07 | Standards checklist: "`reviewer` checks that no wide-event field can identify a person or open a door" | read through the diff | The one field the fix adds is `addWideEventFields({ 'song.id': id });` at song-update.service.ts:32 | PASS |
| B08 | Standards checklist: "`reviewer` checks that a derived type is derived" | read through the diff | `type HeldPoster = Pick<BandRow<'announcements'>, 'posterS3Key' \| 'posterUrl'>;` and `export type ChangeSeenAgain = Pick<ChangeToSend, 'mutations' \| 'input'>;` The inputs kept on the disk are parsed with Zod (`posterInput`, `typedFields`) | PASS |
| B09 | Standards checklist: "`reviewer` checks that the reason on a disable comment is a claim about that line which a reader can check" | `grep -n eslint-disable` over the 48 files | One, at apps/pragma/site/src/components/molecules/RefusedChanges.tsx:21, pre-existing, on a line the fix turns into a `ul` of like lines: "the notice is fixed over the page, so the document scroll never reaches its end" | PASS |
| B10 | Blueprints the new code claims | `scripts/blueprint.sh show service-orchestration`, `core-projection`, `repository-conditional-claim` | `updateSong` claims the song row, reads it, decides in core functions and writes in one transaction, as the blueprint says. `didClaimSongWithin` now carries the `repository-conditional-claim` marker the old `updateSong` carried | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed c1738dabc2cc63f2adc9af16361d5c690ee19110 --coverage --reporter=verbose` | 0. 272 files, 3124 passed. Coverage 100 % of statements, branches, functions and lines. Among the files named: `site/src/routes/catalog/SongEditPage.test.tsx`, `site/src/components/molecules/RefusedChangeNotice.test.tsx`, `site/src/components/organisms/refused-changes.test.tsx`, `site/src/lib/queries/change-requests.queries.test.tsx`, `api/src/helpers/persistence/seen-change.core.test.ts` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed c1738dabc2cc63f2adc9af16361d5c690ee19110 --reporter=verbose` | 0. 75 files, 1011 passed, among them `test/two-changes-to-one-row.test.ts` (92 tests), `test/two-members.test.ts` (11), `api/src/setlists/setlists.controller.test.ts`, `api/src/instruments/instruments.controller.test.ts`, `api/src/members/members.controller.test.ts` | PASS |
| C03 | @borso-app/pragma | `pnpm run typecheck` in `apps/pragma`, run because five types became `z.infer` | 0 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | `find apps/pragma -name '*.utils.ts'` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 15. The poster of an announcement, two at the same moment | `describe.each(LIST_CASES)` › `it('refuses one of two changes of one field sent at the same moment, and keeps the other')` at apps/pragma/test/two-changes-to-one-row.test.ts:570, on the case at :377; `expect(answers.map(({ status }) => status).toSorted(byNumber)).toEqual([200, CONFLICT_STATUS]);` at :578 | PASS |
| D02 | 15 and 18. The later poster is refused, whichever arrives first, and its author is told | `it('refuses the later of two changes of one poster, whichever arrives first, and tells its author')` at apps/pragma/test/two-members.test.ts:413; `expect(poster.refusals()[0]).toMatchObject({ status: 409, body: { error: 'change-conflict', fields: ['posterS3Key'] } });` at :422 | PASS |
| D03 | 6. A refused change of source tracks reaches its author with the song's name | `it('names the song when a change of its source tracks is refused, with no words of its own')` at apps/pragma/site/src/components/organisms/refused-changes.test.tsx:174; the assertion at :180 | PASS |
| D04 | 18. Each of two refused changes names its thing | `it('names the thing of each of two refused changes behind Show, under one sentence')` at apps/pragma/site/src/components/molecules/RefusedChangeNotice.test.tsx:122; `expect(lines.map((line) => within(line).getByText(/^Songs · /u).textContent)).toEqual(['Songs · Last Call', 'Songs · Naima']);` | PASS |
| D05 | 15, for a first write: of two members who both saw nothing, one is refused | `it.each(FIRST_WRITE_CASES)(…)` at two-changes-to-one-row.test.ts:619; the assertion at :632. Seen to fail without the fix (R06) | PASS |
| D06 | 19 (new scope). A change sent again is refused over what a third member wrote since | `it('refuses a change sent again over what a third member wrote since, and tells its author again')` at two-members.test.ts:335; `body: { error: 'change-conflict', fields: ['tonalityStart'] }` and `expect((await readSong(id)).tonalityStart).toBe('D');` | PASS |
| D07 | 19 (new scope). Each request that names what was seen in its input names it again | `it.each(Object.entries(SEEN_NOW))('%s sent again names as seen what the phone holds then')` and `it('plays each request that names again what the phone holds')` in apps/pragma/site/src/lib/queries/change-requests.queries.test.tsx; `expect(naming.toSorted()).toEqual(Object.keys(SEEN_NOW).toSorted());` fails when a request gains `seeNow` and no case | PASS |
| D08 | 15, 17. A date in another spelling | `it('is the stored one in whatever spelling names the same moment')` at apps/pragma/api/src/helpers/persistence/seen-change.core.test.ts:67; the assertion at :69, and `toEqual(['date'])` for another moment | PASS |

## E. Scale

Write paths come from `git diff c1738dabc…..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'`
over the files of the fix commit.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `upsertMasteryDefault` (apps/pragma/api/src/mastery/mastery.repository.ts:44) | Check-then-write on a row that is not there | Held by the primary key `(member_id, instrument_id)`, claimed by `.insert(masteryDefaultTable).values(row).onConflictDoNothing().returning(…)` at :63; losing the claim leads to `[stored] = await claimStored();` and `refuseUnseenChange(seen, row, stored ?? NO_SCORE);` at :71. Concurrent test at apps/pragma/test/two-changes-to-one-row.test.ts:619, case `PUT /api/mastery/defaults`, seen to fail without the claim | PASS |
| E02 | `upsertMasteryOverride` (mastery.repository.ts:160) | Check-then-write on a row that is not there | Held by the primary key `(member_id, instrument_id, song_id)`, claimed at :182; `if (!isWritten) [stored] = await claimStored();` at :188. The score change is still written in the same transaction on both paths. Concurrent test at two-changes-to-one-row.test.ts:619, case `PUT /api/mastery/overrides`, seen to fail without the claim | PASS |
| E03 | `upsertOutreachTemplateBody` (apps/pragma/api/src/outreach/outreach.repository.ts:19) | Check-then-write on a row that is not there | Held by the primary key `id`, claimed at :31; `if (first !== undefined) return first.body;` Concurrent test at two-changes-to-one-row.test.ts:619, case `PUT /api/outreach/template`, seen to fail without the claim | PASS |
| E04 | `upsertTransitionComment` (apps/pragma/api/src/transitions/transitions.repository.ts:45) | Check-then-write on a row that is not there | Held at write time by `.onConflictDoNothing({ target })` at :70 on the unique index of the ordered pair, valid in production (measured). Concurrent test at two-changes-to-one-row.test.ts:619, case `PUT /api/transition-comments/:a/:b`, seen to fail without the claim. The key is an index and not a primary key: see B03 | PASS |
| E05 | `updateConcertAnnouncement` (apps/pragma/api/src/concert-registrations/concert-registrations.repository.ts:98), now reached with `seen.posterS3Key` | Check-then-write on the stored poster | Held by one `UPDATE … SET kind = kind … RETURNING` that claims the session row and answers the stored values before `refuseUnseenChange` at :108. The row always exists, so there is no first write. Concurrent test at two-changes-to-one-row.test.ts:570 on the case at :377 | PASS |
| E06 | `updateSong` (apps/pragma/api/src/songs/song-update.service.ts:30), moved from the repository | Check-then-write on the stored list and fields | Unchanged in substance: `if (!(await didClaimSongWithin(executor, id))) return MISSING;` at :37, before the read at :38. Tests with a held row at apps/pragma/api/src/songs/songs.controller.test.ts:1318 and :1621, passed in C02 | PASS |
| E07 | Per-process state | A module-level cache, counter or rate limit the fix adds | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over the changed files under `apps/pragma/api` finds nothing (exit 1). The new module-level values are constants (`SEEN_FIELD`, `NO_POSTER`) | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B03 — the first write of a transition comment is claimed on the unique index `transition_comment_ordered_pair`, which no ADR grants. It is valid in production (measured), so the refusal holds there today.

## Notes

- No row is UNVERIFIABLE.
- The spec says nothing of a refused change sent again. The fix commit decides it (A05, D06, and the rule added to `apps/pragma/api/src/songs/INVARIANTS.md`). Does the spec take that behaviour as its own, since it is now what ships?
- A request with no `seeNow`, such as `updateTask`, names what was seen from the row the phone redraws when the change is sent again (`showRefusedAgain`, apps/pragma/site/src/lib/band/refused-changes.setup.ts:58). The committed test of a change sent again plays a song only. Is one test of a row with no `seeNow` wanted?
- `AnnouncementView` now answers `posterS3Key` to members. Both routes that answer it are behind `requireMemberSession` (concert-registrations.controller.ts:161 to :180), and the public list of concerts builds its answer without it (concert-registrations.service.ts:68).
- The first-write refusal was measured on the local Postgres only. On Aurora DSQL the loser is aborted at commit and the client retries the transaction whole, which then finds the row and refuses (inferred from round 1's reading of `apps/pragma/api/src/database/client.ts`, not measured).
- The claim, insert, claim again and refuse sequence is written four times, in three repositories. No bullet of the checklist covers it. Is one helper that takes the claim and the insert worth it before a fifth upsert copies it?

## Verdict: PASS
