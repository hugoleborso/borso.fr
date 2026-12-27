# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 7abdd87250e7e3c452ca73ef91ab94ad1cde8285
- Run at: 2026-12-27T17:55:06Z
- Round: 1
- Reviewed: 91418ce32a1183ea1b331d006ced0f87869ae16c
- Touched workspaces: root tooling (`scripts/screens`), @borso-app/pragma

This is round 1 on the revision made since [the last report](technical-validation-2026-12-27-1622.md), which passed. It reads `8f847e1f5`, `5a8eb88ca`, `2d063b751` (documents only) and the one source conflict the merge `91418ce32` resolved, in `TaskForm.tsx`. The other files that merge brought from main are not reviewed here. The other rows of the spec stand in the earlier reports. No commit dismisses a finding of the last report. Its four non-blocking findings are fixed, see A01 to A05.

0 use cases routed to /visual-validation; out of scope for this report. "Old" below is the code at the base, put back in this worktree for the run, then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7, and A02 of the last report | A choice in an open list, which draws no arrow, is not named when it shows whole | scripts/screens/layout-scan.ts:490 | `'select-one': isSelect && field.size > 1 ? 0 : SELECT_ARROW_PX`. **Run:** `<select size=3>` 90 px wide prints nothing. At 60 px it is named, `"First names" takes 74 px in 58 px`. With `size=1` at 90 px it is still named. | PASS |
| A02 | Behaviour 2, and A03 of the last report | The measure of a number cut by its arrows explains the defect | scripts/screens/layout-scan.ts:530-532 | `and its arrows take ${px(field.scrollWidth)} px in ${px(field.clientWidth)} px`. **Run** on 12345 in a 60 px field: `"12345" and its arrows take 55 px in 46 px`. | PASS |
| A03 | Behaviours 7 and 14, and A05 of the last report | The concert form shows its largest capacity, 100000 | apps/pragma/site/src/components/organisms/ConcertEditForm.tsx:69 | `grid-cols-[minmax(0,2fr)_minmax(6.5rem,1fr)]`. **Run:** `pnpm screens pragma --only edition` prints no defect. With the old grid it exits 1: `squeezed field: input "session-capacity", "100000" and its arrows take 73 px in 62 px`, at 320x568. | PASS |
| A04 | Decision of `8f847e1f5` | The form stops at the capacity the server accepts | apps/pragma/site/src/components/organisms/ConcertEditForm.tsx:97-101 | `limitTypedCount(event.target.value, CONCERT_CAPACITY_MAX)`, the constant `sessions.schema.ts:41` and `:90` also read. | PASS |
| A05 | Behaviour 12, and A07 of the last report | The live look no longer names the password field and the date link | scripts/screens/hidden-controls-script.ts:9-13, 31-32 | `(isBare ? inside : control).getBoundingClientRect()` and `isOnItsField`. **Run** on Pragma's local server, signed in: `/login`, `/app` and ten other pages print no control on the four sizes marked *fits*. | PASS |
| A06 | Behaviour 12, "prints the same measures" | The live look names nothing the command accepts | scripts/screens/hidden-controls-script.ts:10-13 | A range over a control without background or border also covers the text its frame shortens with "…". The points then fall outside the control, on its neighbour. **Failing case, run:** a free link 100 px wide with `text-overflow: ellipsis`, beside another element → `"A very long name of a concert that is sh" is partly hidden, 0 to 17 px`. The old script and the shared measure name nothing. **On real screens:** I ran both scripts on every screen of Pragma's walk. The new one adds 14 names the old one did not give, and the shared measure accepts them all. Examples are the members of `/members` at 375x553 with long names, the songs of `/setlists/:setlistId`, and "Modifier" on `/catalog/:songId` at 375x553 with the usual data. Non-blocking because the shared measures are all printed, `pnpm screens` does not use this script, and the extra line only costs the validator a look. Introduced: this branch. Fix size: one line, intersecting the range with the box of the control. | FAIL (non-blocking) |
| A07 | Merge `91418ce32` | The resolution keeps both sides | apps/pragma/site/src/components/organisms/TaskForm.tsx:185-186 | `{members?.map((member) => (` from main, `<li key={member.id} className="max-w-full">` from the branch | PASS |
| A08 | Behaviour 14, "every walk is clean" | On the new measure and the merged code | apps/pragma and apps/last-loop-lepin, the two applications the merge changed | `pnpm screens <app>`, build included, exit 0: `pragma: no defect on 149 screens and sheets, 7038 measures`, `last-loop-lepin: no defect on 146 screens and sheets, 3744 measures`. The seven others were clean at the last report, and no file of theirs changed. The measure changed for an open select, which none has, and in the words of one entry. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `ConcertEditForm.tsx` and `typed-count.utils.ts` read in full, with the changed scripts. No `VOCABULARY.md` or `INVARIANTS.md` changed in the branch's own commits. The form follows `route-form`: one `useForm`, fields as render props. The limit comes from `domain/`. `limitTypedCount` is a generic helper, so `.utils.ts` is its suffix. | no finding | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nP '\bas (?!const\|unknown)'` on the changed files | the only matches are two test titles, `… as "%s"` | PASS |
| B03 | Lint, types and format | `pnpm exec oxlint --type-aware`, `pnpm run typecheck:tooling`, `pnpm --filter @borso-app/pragma run typecheck`, `pnpm exec oxfmt --check` | exit 0 for the four | PASS |

## C. Tests pass

`<base>` is `7abdd87250e7e3c452ca73ef91ab94ad1cde8285`. `scripts/pre-push-passed.sh <base>` printed no gate, so nothing was skipped on its account.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 4 files, 100 tests, `layout-scan.browser.test.ts` and `hidden-controls-script.browser.test.ts` among them | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` | 0, 277 files, 3515 tests, `ConcertEditForm.test.tsx` and `typed-count.utils.test.ts` among them | PASS |
| C03 | @borso-app/last-loop-lepin, for the merge | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <base> --coverage --reporter=verbose` | 0, 63 files, 994 tests | PASS |
| C04 | root | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` | 0, "No test files found". It proves nothing: the tests of the changed scripts are browser tests, run in C01. | PASS, by C01 |
| C05 | e2e | not run: no api/ or domain/ file changed in the branch's own commits. Those in the diff came from main with the merge. | n/a | PASS |
| C06 | touched workspaces | each `*.utils.ts` has a sibling test | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7: a choice of an open list is not named | `says nothing for a choice of an open list, which draws no arrow` at scripts/screens/layout-scan.browser.test.ts:252, `expect(await scan(html)).toEqual([])`. Red on the old code. | PASS |
| D02 | 2: the measure of a number counts its arrows | `counts the arrows of a number in what its field lacks` at scripts/screens/layout-scan.browser.test.ts:315, `expect(defect?.measure).toMatch(/^"12345" and its arrows take (?:5\|6)\d px in 4\d px$/u)`. Red on the old code. | PASS |
| D03 | 12: a link is judged on its text, not on its empty margin | `names a link whose text is under a bar, and not one whose empty margin is` at scripts/screens/hidden-controls-script.browser.test.ts:46, `expect(await read(link(10))).toBe('')`. Red on the old code. | PASS |
| D04 | 12: a field under its own button is not named | `says nothing for a password under the button that shows it` at scripts/screens/hidden-controls-script.browser.test.ts:54, `expect(await read(html)).toBe('')`. Red on the old code. | PASS |
| D05 | The form saves no capacity above the limit | `saves a typed capacity of "1000000" as "100000"` at apps/pragma/site/src/components/organisms/ConcertEditForm.test.tsx:17, `expect(onSubmit).toHaveBeenCalledWith({ venue: 'Le Petit Bain', capacity: saved, friends: {} })`. Red without `limitTypedCount`. | PASS |
| D06 | 7 and 14: a capacity of 100000 shows whole | **structural:** the walk opens the form (`name: 'edition'`, apps/pragma/test/screens/screen-walk.ts:144) on `capacity: CONCERT_CAPACITY_MAX` (band.fixture.ts:90), and CI blocks on its defects. Red with the old grid, see A03. | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Do the branch's commits write to a database or keep server state? | `git log --first-parent --no-merges --name-status <base>..HEAD` lists `scripts/screens/`, `docs/`, one Pragma form, one helper and one fixture. No service, repository or controller. | PASS |

## Blocking findings

None.

## Non-blocking findings

- A06 — the live look now names a free link or button whose long text is shortened with "…", such as a member of Pragma's `/members` at 375x553. It did not before this revision, and the command accepts it.

## Notes

- The live look no longer names an `<input>` covered by any button of the same parent, even a "Save" button lying over all of it. The shared measure, printed in the same run, names both cases I tried: `covered: input "Venue", 3 of 3 points, by button "Save"`. So nothing is lost.
- The five minutes on a CI runner were not measured. Here Pragma's whole walk took 315 s, with other work on the same machine, and CI splits it.

## Verdict: PASS
