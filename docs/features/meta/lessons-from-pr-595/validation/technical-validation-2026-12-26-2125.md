# Technical validation — Friction inventory of PR #595, row 53

- Spec: [`../inventory.md`](../inventory.md), row 53
- Plan: none, a kaizen sweep has none
- Branch: claude/lessons-from-pr-595
- Base: adf025a6a457d0f47e98606698e439eb7de46b91
- Run at: 2026-12-26T21:42:19Z
- Round: 2
- Reviewed: 31d1b712c4a6a81a3787905cddc38f3767c95319
- Touched workspaces: @borso-app/pragma

This is round 2 of [`technical-validation-2026-12-26-2103.md`](./technical-validation-2026-12-26-2103.md). It reads only `git diff 91f397373..HEAD`, one commit, `31d1b712c`. The other rows stand in the earlier reports and are left out. The commit dismisses no finding. 0 use cases routed to /visual-validation.

The probe ran the production build of the reviewed commit in Chromium, with mouse clicks and four gear items added to the seeded concert. A word counts as cut when its letters stand on more than one line. It tried twelve sizes from 320x568 to 1280x600, in English and French, from the Gear tab and the Channels tab. The landscape phones up to 932x430 were tried with and without a notch of 50 px left and right and 34 px at the bottom. Three French cases were not measured, because the probe did not reach the card: from the Gear tab at 320x568 and 359x560, and from the Channels tab at 568x320 with a notch. The same three pass in English.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 53 | "the label stands over the picker on a phone on its side or 320 px wide" | apps/pragma/site/src/components/organisms/StageItemCard.tsx:51 | `'flex min-w-0 flex-col gap-1 portrait:short-screen:min-[22.5rem]:flex-row …'`. The field measured `flex-direction: column` at 320x568, 359x560 and every landscape size | PASS |
| A02 | Row 53 | No holder's name is cut where the label stays beside the picker | same line | At 360x560, 375x553 and 390x600 the field is a row and the picker is 112 to 180 px wide. No word is cut in either language. At 360x560 in English each choice was selected in turn, "Nobody", "Le Petit Bain" and the four members, and none has a cut word | PASS |
| A03 | Row 53 | The taller field pushes nothing off the card | same line | At every size the card's content and its box have the same height, and no control of the card stands outside the window | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, "Nobo/dy" on a card opened from the Channels tab | `31d1b712c` apps/pragma/site/src/components/organisms/StageItemCard.tsx:51. The class no longer uses `stage-landscape`, which needs `data-gear-stage`. At 667x375, 568x320, 812x375 and 932x430, with and without a notch, the card opened from Channels has `data-gear-stage` absent, a picker 207 px wide in English and 216 px in French, and no cut word. For 568x320 with a notch only English was measured | PASS |
| R02 | D03, no test for that card | `31d1b712c` apps/pragma/site/src/components/organisms/StageItemCard.test.tsx:64, `expect(rowClasses).toEqual(['portrait:short-screen:min-[22.5rem]:flex-row'])`. The layout no longer depends on the tab, so the card alone is enough to test it. With the class of `91f397373` put back, this test fails, 1 of 5 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the component and its test | exit 0, nothing printed | PASS |
| B02 | Type assertions limited, no `any` | `grep -nwE 'any\| as [A-Za-z]+'` on the same files | Only `as const satisfies` and the word "any" in a test title | PASS |
| B03 | Standards checklist | `StageItemCard.tsx` read in full against the naming, purity, typing, front-end and data-fetching `reviewer` bullets | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 91f397373238379b76d060f628c57530aa205287 --coverage --reporter=verbose`, 11 files and 420 tests, with `StageItemCard.test.tsx` and `SessionGearPage.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/pragma, e2e | not run: no api/ or domain/ file changed | none | PASS |
| C03 | @borso-app/pragma | Every `*.utils.ts` has its `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The label stands over the picker on a phone on its side or 320 px wide, whichever tab opened the card | `'stacks a field under its label on a phone on its side or 320 px wide, so the name of a holder is never cut in two'` at apps/pragma/site/src/components/organisms/StageItemCard.test.tsx:64, `expect(field?.classList.contains('flex-col')).toBe(true)` and the `rowClasses` line of R02 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | `git log --stat 91f397373..HEAD` lists one component, its test, documents and a tally. None is a `*.service.ts`, a `*.repository.ts` or a `*.controller.ts` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Row 53 now says "at seven sizes" without naming them. This run did not try to match them, and its own twelve sizes agree with the result.

## Verdict: PASS
