# Technical validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: 5e0086fb96fb86d4e3fb3b7e0f719990915d087f
- Run at: 2026-12-26T21:36:12+00:00
- Round: 1
- Reviewed: cbe40dd6c3724c48cf63693caa7263f9694f2f65
- Touched workspaces: @borso-app/pragma

The previous report, [`technical-validation-2026-12-26-2125.md`](./technical-validation-2026-12-26-2125.md), was a round 2 that passed, so this is round 1 on the revision made since, `git diff 5e0086fb9..HEAD`: the one commit `cbe40dd6c`. It changes behaviours 6 and 7 of the spec and their code. The other rows stand in the earlier reports and are left out. The spec is in the short form, so categories A and D come from its *Behaviour* bullets and the files from the diff. 1 use case (behaviour 7, layout) routed to /visual-validation; out of scope for this report. Category A still gives measurements taken here in Chromium, on the local dev server with a seeded database. `organisms/` stands for `apps/pragma/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 6, clause added | The sheet that asks for a song on the vote page "draws no empty list when nothing is found" | organisms/SuggestSongField.tsx:81 | `{search.data === undefined \|\| search.data.hits.length === 0 ? null : (` before `<ListBox`. The sentence "nothing found" comes from `selectSuggestionOutcome`, which the change leaves alone | PASS |
| A02 | Behaviour 7 | The form scrolls nowhere but through its results, its own refusal shown, with no notice | organisms/InspirationForm.tsx:155, :293, :296 | `composeClassName(FIELD_CLASS, 'min-h-0')` and `className="h-11 min-h-11!"`. Measured in French at 375x553, 390x650, 412x720, 1280x720, and also 320x568 and 375x667: *Passage* with a video, with "La fin doit venir après le début." and "Un passage dure 10 minutes au plus.", overflows by 0 px. *Morceau* with results and "Colle le lien d’une vidéo YouTube." scrolls by less than the height of its list (1570 px for a list of 1573 px at 375x553) | PASS |
| A03 | Behaviour 7 | The same under one notice at 375 by 553 | organisms/YoutubePassagePlayer.tsx:64, organisms/InspirationForm.tsx:52, :155 | `low-phone-with-strip:max-h-24`, `low-phone-with-strip:gap-0.5`, `low-phone-with-strip:gap-1`. Measured under a real refusal notice (49 px in French, 37 px in English): *Passage* with a video and each of its two refusals overflows by 0 px. *Morceau* with results and its refusal scrolls 1573 px for a list of 1573 px in French, 1561 px in English. The five other sizes of A02 fit too, in both locales | PASS |
| A04 | Behaviour 7 | "The *Note* field starts on one line, grows with its text, and scrolls inside itself once the form is full" | organisms/InspirationForm.tsx:296 | `h-11 min-h-11!`. Measured: 44 px when empty at every size; 90 px for three lines at 412x720, where there is room, with nothing hidden; 44 to 104 px for 4000 letters, the rest scrolling inside the field and the form overflowing by 0 px | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the six changed files under `apps/` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | only `as const`, and words in test titles | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `InspirationForm.tsx`, `RegistrationFollowUpSheet.tsx`, `SuggestSongField.tsx` and `YoutubePassagePlayer.tsx` read in full | no bullet broken by the revision. It adds no text, no limit, no effect and no state | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 5e0086fb96fb86d4e3fb3b7e0f719990915d087f --coverage --reporter=verbose` (16 files, 499 tests, `SuggestSongField.test.tsx`, `InspirationForm.test.tsx`, `screens-fit.test.tsx` and `screens-fit-safari.test.tsx` among them) | 0 | PASS |
| C02 | @borso-app/pragma, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: no empty list when nothing is found | `it('says nothing was found when the search answered with no result')` at organisms/SuggestSongField.test.tsx:51; `expect(screen.queryByRole('listbox')).toBeNull()` (:58). Probe: without the `hits.length === 0` condition it fails at :58 | PASS |
| D02 | 7: no scroll, and the height of the *Note* field | - | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The revision writes no database and keeps no server state | `git diff --stat 5e0086fb9 HEAD` lists six site files and files under `docs/`; no `api/` file | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec is incomplete on one point. The revision also removes the empty list from `RegistrationFollowUpSheet.tsx:227`, and behaviour 6 names only the sheet of the vote page. No test holds that line. The sheet cannot open today (`ConcertSignUpCard.tsx:41`, `IS_FOLLOW_UP_ASKED = false`), as the report of 21:25 checked.
- On a phone held sideways, 667x375, *Passage* with a video overflows by 241 px. It is no finding: `docs/standards/05-frontend-architecture.md:67` and `scripts/hooks/checks/screen-fits.core.ts` let that size scroll. Behaviour 7 does not say so.
- The no-notice measurements were taken in French only, the ones under a notice in French and English. Two notices at once were not measured, and the spec claims nothing about them.
- `screens-fit-safari.test.tsx` is stricter after the revision. It drops `h-11`, `min-h-0` and `min-h-11` from the classes a low phone may use, and `InspirationForm.tsx` from the files that may set a height there.
- C01 printed `Unknown% (0/0)` for coverage, because the revision changes no file the coverage counts.
- The probe of D01 edited a tracked file, restored from a copy. `git status` was clean before this report was written.

## Verdict: PASS
