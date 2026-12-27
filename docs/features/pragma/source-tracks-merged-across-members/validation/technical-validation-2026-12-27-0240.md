# Technical validation — Two members change the source tracks of one song and both changes are kept

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/changes-merged-across-members (reviewed in the worktree `worktree-agent-abf7142f85369be60`)
- Base: bb113ebf205d6204b6af23ac5ef5d8489668f5a4
- Run at: 2026-12-27T02:21:04Z
- Round: 1
- Reviewed: 512e6bb1f6199637054535ec961e0f10bf882395
- Touched workspaces: @borso-app/pragma

The verdict is PASS, with two non-blocking findings. Both sit on the two lines
this revision rewrote.

This is round 1 on the revision made since
[`technical-validation-2026-12-27-0206.md`](./technical-validation-2026-12-27-0206.md),
a round 1 that passed. It reads
`git diff bb113ebf205d6204b6af23ac5ef5d8489668f5a4...HEAD`, the `Reviewed:`
line of that report. The other rows of the spec stand in the three earlier
reports and are left out here. `git rev-list --merges` prints nothing above the
base.

The revision holds one commit, `512e6bb1f`. In the app it changes two lines and
no code:

- The `Held by` line of the rule on a change sent again, at
  `apps/pragma/api/src/songs/INVARIANTS.md:125`, now names the task test.
- The `describe` of `RefusedChangeNotice.test.tsx:225` loses the word
  "deleted".

The rest of the diff is the earlier report, three lines of the kaizen log and
two of the hook firings.

The spec is in the short form. 0 use cases are routed to /visual-validation in
this revision, which changes nothing a browser draws.

Two probes ran in the worktree and were undone, each file copied back from the
work folder. `git status --short` printed nothing after the first, and the
second was copied back the same way. Logs are in the work folder: `core.log`,
`lint.log`, `e2e-changed.log`, `e2e-two-members.log`,
`probe-song-seenow-red-e2e.log`, `probe-song-seenow-red-core.log` and
`probe-task-seen-at-save-red.log`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 22 | A refused change sent again names what its author's phone shows when it is sent, in place of what they saw when they saved | apps/pragma/site/src/lib/band/refused-changes.setup.ts:64, apps/pragma/site/src/lib/queries/change-request-body.core.ts:54, apps/pragma/site/src/lib/queries/catalog-change-requests.queries.ts:48 | Unchanged by this revision: `git diff bb113ebf205d6204b6af23ac5ef5d8489668f5a4...HEAD --stat` lists no source file. A row is redrawn on the one the phone holds, `rowsByName.get(mutation.collection)?.show({ ...mutation, modified });`, and read as seen, `return { ...body, seen: pickFields(original, body) };`. A song names it through `seeNow: ({ mutations: [song], input }, { songs }) => nameSongHeld(typedFields.parse(input), songs.get(song?.key ?? '')),`. Each path was seen to fail its test when switched off (B03, D01) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/molecules/RefusedChangeNotice.test.tsx`, the one changed file lint reads | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z<{\[]'` on the same file | `grep -nw any` exits 1. The three `as` hits, at :20, :78 and :190, are `as const` | PASS |
| B03 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule, because a title can match while the test checks something else" | read `apps/pragma/api/src/songs/INVARIANTS.md` in full, then two probes | `Held by: `test/two-members.test.ts` › refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that` at apps/pragma/api/src/songs/INVARIANTS.md:125, under `## Song`. A song names what the phone holds through `seeNow` of `updateSong` (catalog-change-requests.queries.ts:48), a path the task test never takes. With those two lines removed, the tonality of a song sent again over a third member's value is no longer refused, and the test named here stays green. The test named here before, `refuses a change sent again over what a third member wrote since, and tells its author again` (test/two-members.test.ts:337), turns red on `AssertionError: expected [] to have a length of 1 but got +0` (measured, `probe-song-seenow-red-e2e.log`: `Tests 1 failed \| 11 passed`). The core test `updateSong sent again names as seen what the phone holds then` (change-requests.queries.test.tsx:1814) turns red too (measured, `probe-song-seenow-red-core.log`). The task test does fail when a row sent again names what was seen at save time (D01), so it holds the rule for a task, and `apps/pragma/api/src/tasks/INVARIANTS.md` has no such rule; Introduced: this branch, in `512e6bb1f`; Fix size: one file, or two when the task rule moves to the tasks folder | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition" | read the `describe` this revision renamed, with its five tests | `describe('about a thing whose title is very long', () => {` at apps/pragma/site/src/components/molecules/RefusedChangeNotice.test.tsx:225. The test at :309 shows `showAlone({ ...REFUSAL, typedTexts: [] });` at :311, a refused change with no name and `deleted: null`, so a thing with no title at all. Its printed name, `about a thing whose title is very long > keeps Show where the message is cut beside the cross, whatever room it has beside Show`, states a condition the test does not set up. The cut comes from the stub of `scrollHeight` alone; Introduced: this branch, the title in `512e6bb1f` and the test in `bb113ebf2`; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read the rule of `INVARIANTS.md:123` against the code | `- A change a member sends again names what their phone holds then, so it is refused in turn when a third member changed the same field since.` True of a song, by `seeNow` of `updateSong`, and seen refused in the run of C03 (test/two-members.test.ts:337 green, its `status: 409` at :370) | PASS |
| B06 | The gate on `Held by` lines | `bash scripts/check-vocabulary-paths.sh` | exit 0: `every term names a folder that exists and reaches its invariants, every Held by names a test that exists` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed bb113ebf205d6204b6af23ac5ef5d8489668f5a4 --coverage --reporter=verbose` | 0. 1 file, `site/src/components/molecules/RefusedChangeNotice.test.tsx`, 19 passed, the five under `about a thing whose title is very long` among them. The coverage table prints `Unknown% ( 0/0 )`, no source file being changed | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed bb113ebf205d6204b6af23ac5ef5d8489668f5a4 --reporter=verbose`, run because `api/src/songs/INVARIANTS.md` changed | 0, and it names no test file. No `api/` or `domain/` source file changed, so its `--changed` selects nothing. C03 runs the file the changed line names | not run: no api/ or domain/ source file changed |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e test/two-members.test.ts --reporter=verbose`, the test file the changed `Held by` line names | 0. 1 file, `test/two-members.test.ts`, 12 passed, with `refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that` | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | a loop over `find apps/pragma -name '*.utils.ts'` prints none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 22. A refused change sent again names what the phone shows when it is sent, in place of what its author saw when they saved | `it('refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that')` at apps/pragma/test/two-members.test.ts:475, the test the revision now names. The assertion that fails when the claim is false is `await waitFor(async () => expect(await readTitles()).toEqual(['Rent a truck']), …)` at :523. Seen to fail here with the row seen at save time forced onto the change sent again (measured, `probe-task-seen-at-save-red.log`: `AssertionError: expected [ 'Hire a van' ] to deeply equal [ 'Rent a truck' ]`, `Tests 1 failed \| 11 passed`) | PASS |
| D02 | 22. Sent again after a third member typed another value, it is refused with 409 and the stored value is left as it is | same test. `expect(phone.refusals()[0]).toMatchObject({ status: 409, body: { error: 'change-conflict', fields: ['title'] } });` at :514 and `expect(await readTitles()).toEqual(['Hire a van']);` at :518, after the third member's write answers 200 at :506 | PASS |
| D03 | 22. Sent again from a phone that shows the third member's value, it is applied | same test. `await expectTitleOnPhone('Hire a van');` at :519 sets the condition, then the assertion at :523 and `expect(phone.refusals()).toEqual([]);` at :526 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No write path and no kept state in the revision | Does the diff write to a database or keep state | `git diff bb113ebf205d6204b6af23ac5ef5d8489668f5a4...HEAD --stat -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The whole diff under `apps/` is one line of `INVARIANTS.md` and one `describe` title of a test | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B03 — the rule on a change sent again sits under `## Song` of `apps/pragma/api/src/songs/INVARIANTS.md:123` and now names a task test that stays green when a song sent again stops naming what the phone holds (measured). The test named there before catches that case and misses the other one. `updateSong sent again names as seen what the phone holds then` of `change-requests.queries.test.tsx:1814` asserts the song's path directly.
- B04 — the test of `RefusedChangeNotice.test.tsx:309` prints under `about a thing whose title is very long` and shows a refused change with no title.

## Notes

- No row is UNVERIFIABLE.
- Behaviour 22 has two paths on the phone. A row read through `nameWhatWasSeen` is redrawn on the row the phone holds, and a song, an order and a poster name it through `seeNow`. One e2e test holds each path for half of the behaviour: the task test tells "seen at save" from "seen when sent" on the row path, and the song test of test/two-members.test.ts:337 only sees a refusal on the `seeNow` path. Does a song sent again from a phone that shows the third member's value, the second half of behaviour 22, need its own e2e, the core test of :1814 reading `seeNow` without a server?
- The tests at RefusedChangeNotice.test.tsx:276 and :293 show a name of sixty characters under the same `describe`. Sixty characters wrap in the bar at a phone's width, so they are left out of B04.
- `test:e2e --changed` exits 0 and names no file when only a `Held by` line moves to another test (C02). The gate of B06 checks that the title exists, never that the test ran.

## Verdict: PASS
