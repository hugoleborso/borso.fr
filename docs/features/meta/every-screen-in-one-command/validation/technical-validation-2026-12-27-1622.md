# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 80744e9ab5f0b5fe5aa7bc397b31ab6b8da9f1c8
- Run at: 2026-12-27T17:11:08Z
- Round: 1
- Reviewed: 7abdd87250e7e3c452ca73ef91ab94ad1cde8285
- Touched workspaces: root tooling (`scripts/screens`, `scripts/browser/screens.ts`), @borso-app/pragma

This is round 1 on the revision made since [the last report](technical-validation-2026-12-27-1441.md), which passed. It reads two commits, `7e22cfee8` and `7abdd8725`, and one that only adds documents, `e3c30b861`. The merge `3408d6691` had no conflict to resolve, and the files it brought from main are not reviewed here. The other rows of the spec stand in the earlier reports. No commit dismisses a finding of the last report. Both of its non-blocking findings are fixed, see A01 and D01 to D03.

0 use cases routed to /visual-validation; out of scope for this report. "Old" below is the script at the base, run on the same page as the new one, in the repository's Chromium.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7, and A04 of the last report | A number, a search hint or a choice cut beside what the browser draws is named | scripts/screens/layout-scan.ts:487-495, 524-525 | `field.type === 'number' && field.scrollWidth > field.clientWidth + ROUNDING_PX`. **Run** on every width from 40 to 259 px, in four fonts: the widest number and search field the scan names is 1 px narrower than the widest one the browser cuts, which is the rounding it allows. The arrow of a select takes 20.0 to 20.8 px at 12 and 16 px, for `SELECT_ARROW_PX = 20`. | PASS |
| A02 | Behaviour 7 | A field whose text shows whole is not named | scripts/screens/layout-scan.ts:489 | `'select-one': SELECT_ARROW_PX` also covers a select drawn as an open list, which has no arrow. **Failing case, run:** `<select size=3>` 90 px wide, `font:16px serif`, with "First names" chosen → `"First names" takes 74 px in 68 px`, where its content box is 88 px. Non-blocking because no application has a select with `size`. Introduced: this branch. Fix size: one line. | FAIL (non-blocking) |
| A03 | Behaviour 2, "the kind, the element, the measure" | The measure explains the defect | scripts/screens/layout-scan.ts:527-531 | A number caught by its `scrollWidth` prints the width of its text and a room that still counts the arrows. **Failing case, run:** the number 12345 in a 60 px field → `"12345" takes 40 px in 46 px`, which reads as a text that fits. The defect itself is right. Introduced: this branch. Fix size: one line. | FAIL (non-blocking) |
| A04 | Behaviours 7 and 14 | The friends field of a concert shows its largest count, 1000 | apps/pragma/site/src/components/organisms/ConcertEditForm.tsx:117 | `w-18 shrink-0 sm:w-20`. **Run** on the live form: with 1000 typed, `scrollWidth` and `clientWidth` are both 54 at 375, 320 and 1280 px. With the old `w-13 sm:w-17` put back, `pnpm screens pragma --only edition` exits 1 and names it on the six sizes. The old measure named it on four. | PASS |
| A05 | Behaviours 7 and 14 | The other number of the same form shows its largest value too | apps/pragma/site/src/components/organisms/ConcertEditForm.tsx:88-95 | `CONCERT_CAPACITY_MAX` is 100,000, and the fixture holds 120 (`band.fixture.ts:90`). **Failing case, run and pictured:** capacity 100000 at 320x568 shows "10000". With that value in the fixture, the command names it: `squeezed field: input "session-capacity", "100000" takes 59 px in 62 px`, exit 1. Non-blocking because 99999 fits, so one accepted value on one size is cut, and the page header shows it whole. Introduced: pre-existing. Fix size: two files, the field and the fixture. | FAIL (non-blocking) |
| A06 | Behaviours 12 and 17, and row 12b of the visual report of 14:41 | With a sheet open, the live page no longer names the controls behind it | scripts/screens/hidden-controls-script.ts:2-3, 8 | `const scope = sheets.at(-1) ?? document;`. **Run** with `scripts/browser/screens.ts` on Pragma, signed in: the sheet "New bar" on `/bars` prints no control on any size, and `/catalog` no longer names a row under "Add a song". | PASS |
| A07 | Behaviour 12, "prints the same measures" | The live page names nothing the command accepts | scripts/screens/hidden-controls-script.ts:24-28 | `[top + 3, top + height / 2, bottom - 3]` are stricter points than those of the shared measure. **Failing cases, run at 375x553:** `/login` prints `"" is partly hidden, 270 to 314 px`, which is the password field under its own "Show password" button. `/app` prints `"Sun, Dec 27, 2026 · 18:08" is partly hidden, 101 to 145 px`. The walk of Pragma accepts both screens. Non-blocking because the shared measures are all printed and the extra line only costs the validator a look. Introduced: pre-existing, it came from main with #617. Fix size: one file. | FAIL (non-blocking) |
| A08 | Behaviour 14, "every walk is clean" | On the new measure and the merged code | apps/*/test/screens/screen-walk.ts | `pnpm screens <app>`, build included, exit 0 and "no defect" for the nine: pragma 7038 measures, archipel 3144, banana-rush 660, borso-fr 282, borsouvertures 3498, last-loop-lepin 3744, mois-des-darons 6570, skull-king 1236, talos 2856. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `ConcertEditForm.tsx`, `layout-scan.ts`, `hidden-controls-script.ts` and `scripts/browser/screens.ts` read in full. No `VOCABULARY.md` or `INVARIANTS.md` changed. `ConcertEditForm.tsx:42` follows `route-form`: one `useForm`, fields as render props. | no finding beyond A05 | PASS |
| B02 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE any` and `grep -nP '\bas (?!const\|unknown)'` on the changed files | the only match is a word of the usage text, scripts/browser/screens.ts:22 | PASS |
| B03 | Lint, types and format | `pnpm exec oxlint --type-aware`, `pnpm run typecheck:tooling`, `pnpm --filter @borso-app/pragma run typecheck`, `pnpm exec oxfmt --check` on the changed files | exit 0 for the four | PASS |

## C. Tests pass

`<base>` is `80744e9ab5f0b5fe5aa7bc397b31ab6b8da9f1c8`. `scripts/pre-push-passed.sh <base>` printed no gate, so nothing was skipped on its account.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 4 files, 96 tests, `layout-scan.browser.test.ts` and `hidden-controls-script.browser.test.ts` among them | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` | 0, 11 files, 441 tests, `screens-fit.test.tsx`, which renders the form, among them | PASS |
| C03 | root | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` | 0, 38 tests of `merge-deploys-prod.core.test.ts`, which came from main. The feature's tests are in C01. | PASS |
| C04 | @borso-app/pragma, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C05 | @borso-app/pragma and `scripts/` | each `*.utils.ts` has a sibling test | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7: a number cut by the arrows of its field is named | `names squeezed field for a number cut by the arrows of its field` at scripts/screens/layout-scan.browser.test.ts:148, `expect((await scan(html)).map((defect) => defect.kind)).toContain(kind)` at :187. Red on the old measure. | PASS |
| D02 | 7: a search hint cut by the cross is named | `… a hint cut by the cross of its search field` at :153, assertion at :187. Red on the old measure. | PASS |
| D03 | 7: a choice cut by its arrow is named | `… a choice cut by its arrow` at :158, assertion at :187. Red on the old measure. | PASS |
| D04 | 7: the same three with their room are not named | `says nothing for a number, a hint and a choice whole beside what the browser draws` at :248, `expect(await scan(html)).toEqual([])` at :308 | PASS |
| D05 | 7 and 14: 1000 friends show whole | **structural:** the walk opens the form (`name: 'edition'`, apps/pragma/test/screens/screen-walk.ts:144) on `[memberId(1)]: FRIENDS_PER_MEMBER_MAX` (band.fixture.ts:91), and CI blocks on its defects. Red with the old width, see A04. | PASS |
| D06 | 12 and 17: the page behind a sheet, or behind its veil, is not named | `says nothing for the page behind a sheet that is no dialog element` and `… behind the veil of a sheet` in scripts/screens/hidden-controls-script.browser.test.ts, `expect(await read(html)).toBe('')` at :58. Both red on the old script. | PASS |
| D07 | 5 and 12: a button the page scrolls out from under a bar is not named | `says nothing for a button the page scrolls out from under a bar`, assertion at :58. Red on the old script. | PASS |
| D08 | 12: a covered button of the page, of the open sheet, or fixed on a page that scrolls is still named | `names a button under a bar`, `names a button of an open sheet under a bar`, `names a fixed button under a bar, on a page that scrolls`, `expect(await read(html)).toBe('"Save" is partly hidden, 10 to 54 px')` at :40 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Do the branch's commits write to a database or keep server state? | `git log --first-parent --name-status <base>..HEAD` lists, outside the merge, `scripts/`, `docs/`, one Pragma form and one fixture. The form's payload is unchanged. | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — a select drawn as an open list loses 20 px for an arrow it does not have, so a text that fits is named. No application has one.
- A03 — a number cut by its arrows prints a measure that reads as a text that fits, "takes 40 px in 46 px".
- A05 — a capacity of 100000, the largest accepted, shows "10000" in the concert form at 320x568, and no fixture holds it.
- A07 — the live page still names a password field under its own "Show password" button, and the date on Pragma's `/app`. The command accepts both.

## Notes

- The five minutes on a CI runner were not measured. Here, Pragma's whole walk took 366 s and Archipel's 305 s, while other walks and probes ran on the same machine, so these times say nothing certain about CI.
- Question: should a small dialog that does not cover the page hide the page from the measure? With one open, both the shared measure and the live look judge only the dialog, so a covered button beside it is not named. Archipel's `BuildPanel` on a wide screen is such a dialog. Its walk also opens the screen without the panel. The live look did name it before this revision.

## Verdict: PASS
