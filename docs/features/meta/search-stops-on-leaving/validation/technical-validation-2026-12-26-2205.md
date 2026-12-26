# Technical validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: cbe40dd6c3724c48cf63693caa7263f9694f2f65
- Run at: 2026-12-26T22:05:11+00:00
- Round: 1
- Reviewed: 7a718e408c47efbd46f9b046eed66704b6340179
- Touched workspaces: @borso-app/pragma

The previous report, [`technical-validation-2026-12-26-2135.md`](./technical-validation-2026-12-26-2135.md), was a round 1 that passed, so this is round 1 on the revision made since, `git diff cbe40dd6c..HEAD`: the one commit `7a718e408`. It changes the height of the *Note* field (behaviour 7) and the text of behaviour 6. The other rows stand in the earlier reports and are left out. The spec is in the short form, so categories A and D come from its *Behaviour* bullets and the files from the diff. 1 use case (behaviour 7, layout) routed to /visual-validation; out of scope for this report. Category A still gives measurements taken here in Chromium, on the local dev server with a seeded database. `atoms/` and `organisms/` stand for the folders under `apps/pragma/site/src/components/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7 | "The *Note* field starts on one line" | atoms/AutoGrowTextarea.tsx:72, organisms/InspirationForm.tsx:296 | `isOneLineAtFirst && 'h-11 min-h-11'` and `isOneLineAtFirst`. Measured: 44 px when empty, after `a`, after `abcd`, and again once cleared, at 375x553, 390x650, 320x568, 375x667, 412x720 and 1280x720. The top of the sheet does not move at the first letter. A saved note of one letter reopens at 44 px | PASS |
| A02 | Behaviour 7 | "grows with its text" | atoms/AutoGrowTextarea.tsx:14 | `element.style.setProperty('height', isOneLineAtFirst ? HEIGHT_OF_ITS_TEXT : HEIGHT_OF_ITS_ROWS);` then the height is set from `scrollHeight`. Measured at 412x720, where there is room: 44, 66 and 90 px for one, two and three lines, nothing hidden. A saved note of two lines reopens at 66 px, and a trip to the other tab keeps the height | PASS |
| A03 | Behaviour 7 | "scrolls inside itself once the form is full" | atoms/AutoGrowTextarea.tsx:71 | `'min-h-16.5 resize-none overflow-y-auto'`. Measured: 15 lines give 104 px at 412x720 with 274 px scrolled inside the field, and the form overflows by 0 px. The field stays scrolled to the caret while typing | PASS |
| A04 | Behaviour 7 | The form scrolls nowhere but through its results, with its refusal shown, under one notice or none | organisms/InspirationForm.tsx:293, :296 | 126 measures on the six sizes, none scrolls beyond its list. Under a notice (49 px in French, 37 px in English) at 375x553, *Passage* with a video and each of its two refusals overflows by 0 px, also with 4000 letters in the note | PASS |
| A05 | Behaviour 6, clause added | "Neither that sheet nor the follow-up sheet draws an empty list when nothing is found" | organisms/RegistrationFollowUpSheet.tsx:227, organisms/SuggestSongField.tsx:81 | `{search.data === undefined \|\| search.data.hits.length === 0 ? null : (` before `<ListBox` in the follow-up sheet. The code is of `cbe40dd6c`; the revision makes the spec name it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the three changed files under `apps/` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | three `as const`, nothing else | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `AutoGrowTextarea.tsx` and `InspirationForm.tsx` read in full, against blueprint `atom-variant` | no bullet broken by the revision. It adds one boolean prop, not a family, and no text, limit or effect | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed cbe40dd6c3724c48cf63693caa7263f9694f2f65 --coverage --reporter=verbose` (32 files, 700 tests, `AutoGrowTextarea.test.tsx`, `InspirationForm.test.tsx`, `screens-fit.test.tsx` and `screens-fit-safari.test.tsx` among them) | 0 | PASS |
| C02 | @borso-app/pragma, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7: the *Note* field stays on one line for one line of text | `it('stays on one line for a text of one line, when it starts there')` at atoms/AutoGrowTextarea.test.tsx:111; ``expect(notes.style.height).toBe(`${String(ONE_LINE_HEIGHT_PX + BORDER_HEIGHT_PX)}px`)`` (:122). Probe: with the measure back on `auto` it fails at :122, `66px` for `44px` | PASS |
| D02 | 7: the field grows with its text | `it('grows with what the member types')` at atoms/AutoGrowTextarea.test.tsx:101; ``expect(notes.style.height).toBe(`${String(TYPED_TEXT_HEIGHT_PX + BORDER_HEIGHT_PX)}px`)``. It runs without `isOneLineAtFirst`; both modes share the line that sets the final height | PASS |
| D03 | 7: real heights, and no scroll of the form | - | routed to /visual-validation |
| D04 | 6: the follow-up sheet draws no empty list | (none found): no test file renders `RegistrationFollowUpSheet`. Failing case: removing `search.data.hits.length === 0` from it draws an empty `listbox` for a search with no result, and no test fails. Non-blocking because the code is right (A05) and no member can open the sheet: `const IS_FOLLOW_UP_ASKED = false;` at organisms/ConcertSignUpCard.tsx:41 | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The revision writes no database and keeps no server state | `git diff --stat cbe40dd6c HEAD` lists three site files and files under `docs/`; no `api/` file | PASS |

## Blocking findings

None.

## Non-blocking findings

- D04 — the spec now names the empty list of the follow-up sheet, and no test holds it. The sheet is switched off.

## Notes

- The measures of A04 are 42 without a notice, in French only, and 84 under a notice, in French and English. The *Note* heights of A01 to A03 come from the same runs, and the saved notes from 412x720 in French.
- Where the form is already full, a second line does not raise the field, or raises it by a few pixels, and the text scrolls inside: 44 px at 390x650 with a refusal shown, 51 px at 375x553. That is what behaviour 7 says.
- C01 printed `Unknown% (0/0)` for coverage, because the revision changes no file the coverage counts.
- The probe of D01 edited a tracked file, restored from a copy. `git status` was clean before this report was written.

## Verdict: PASS
