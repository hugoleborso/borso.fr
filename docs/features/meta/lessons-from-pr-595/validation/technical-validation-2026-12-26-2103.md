# Technical validation — Friction inventory of PR #595, row 53

- Spec: [`../inventory.md`](../inventory.md), row 53, with row 54 and the dantotsu limit the diff edits
- Plan: none, a kaizen sweep has none
- Branch: claude/lessons-from-pr-595
- Base: adf025a6a457d0f47e98606698e439eb7de46b91
- Run at: 2026-12-26T21:13:11Z
- Round: 1
- Reviewed: 91f397373238379b76d060f628c57530aa205287
- Touched workspaces: @borso-app/pragma

This is round 1 on the revision made since [`technical-validation-2026-12-26-2050.md`](./technical-validation-2026-12-26-2050.md), which passed. It reads two commits, `1306b04e2` and `91f397373`. The other rows stand in the earlier reports and are left out. 0 use cases routed to /visual-validation: row 53 is a claim about layout, so A also measured it in a browser.

The probes ran the production build of the reviewed commit with Chromium, real mouse events and four gear items added to the seeded concert. A word counts as cut when its letters stand on more than one line. The notch is 50 px left and right and 34 px at the bottom, set through `Emulation.setSafeAreaInsetsOverride`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 53 | "the link is the disc" | apps/pragma/site/src/components/molecules/BackLink.tsx:16, ConcertStage.tsx:126 | `stage: 'w-11 justify-center text-stage-ink'`, and the wrapper lost its `px-3`. The link and the disc have the same box, 44 by 44 at 12,8, at 667x375, 568x320, 812x375, 932x430 and 1000x500, and at 62,8 beside a notch. Mouse clicks at x=14, 17, 32, 47 and 54, y=30, each lead to `/sessions/<id>?view=details` | PASS |
| A02 | Row 53 | "the label stands over the picker", for a card opened from the Gear tab | apps/pragma/site/src/components/organisms/StageItemCard.tsx:50-51 | `stage-landscape:flex-col stage-landscape:items-start stage-landscape:gap-0.5`. The picker is 207 px wide and "Nobody" is whole at 667x375, 568x320, 812x375 and 932x430, with and without a notch, in English and in French | PASS |
| A03 | Row 53, commit `91f397373` "cut no word on the gear screen of a phone on its side" | The same card, opened from the Channels tab | apps/pragma/site/src/components/organisms/StageItemCard.tsx:51, GearStageBoard.tsx:216 and 260 | **Failing case**: in English at 667x375, open the gear of a concert, tap "Channels", then tap "3 Item voice", which nobody has. The card shows "Nobo" then "dy", in a picker 72 px wide on the line of its label. The same at 568x320, 812x375 and 932x430 without a notch, and at 667x375, 812x375 and 932x430 with one. The class applies only under `html:has([data-gear-stage])` (tokens.css:113). `data-gear-stage={isStageShown ? '' : undefined}`, and `isStageShown` is false when the tab is `channels` and the card is only in full screen, so `short-screen:flex-row` wins. French, tried at 667x375 and 812x375, cuts no word there, but its label stays beside the picker. Introduced: pre-existing, the fix does not reach it. Fix size: one file | FAIL (blocking) |
| A04 | Row 53 | "the list keeps 320 px beside a notch" | apps/pragma/site/src/components/organisms/GearStageBoard.tsx:68 | `stage-landscape:grid-cols-[minmax(0,1fr)_calc(20rem+env(safe-area-inset-right))]`, matched by `stage-landscape:pr-[calc(1rem+env(safe-area-inset-right))]` on the column. No word of the list is cut, "Multiprise" included, at the four sizes with a notch and in both languages. No control of the stage covers another at 667x375 and 812x375 | PASS |
| A05 | Row 53 | The other three places of the back link keep their look | apps/pragma/site/src/components/molecules/BackLink.tsx:15-20 | `-ml-1 px-1` left the shared classes and opens `page`, `titleLine` and `besideCover`. Each of the three ends with the same set of classes as before | PASS |
| A06 | Row 54 | "no-op" | none | The diff holds no change to `scripts/phone.sh`, as the row says | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four components and three test files changed | exit 0, nothing printed | PASS |
| B02 | Type assertions limited, no `any` | `grep -nwE 'any\| as [A-Za-z]+'` on the same files | Only `as const`, `expect.any(String)` and the word "any" in a test title | PASS |
| B03 | Standards checklist | The four components read in full against the `reviewer` bullets | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed adf025a6a457d0f47e98606698e439eb7de46b91 --coverage --reporter=verbose`, 48 files and 787 tests, with `ConcertStage.test.tsx`, `StageItemCard.test.tsx` and `SessionGearPage.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/pragma, e2e | not run: no api/ or domain/ file changed | none | PASS |
| C03 | @borso-app/pragma | Every `*.utils.ts` has its `*.utils.test.ts` | `find` printed none without | PASS |

## D. Test coverage of spec

The three class changes were taken out together, and the three tests below failed, 3 of 42. The files were then restored.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The link is the whole disc | `'gives the way back the whole width of its disc'` at apps/pragma/site/src/components/organisms/ConcertStage.test.tsx:70, `expect(link.classList.contains('w-11')).toBe(true)` | PASS |
| D02 | The label stands over the picker, for a card opened from the Gear tab | `'stacks a field under its label on a phone on its side, so the name of a holder is never cut in two'` at apps/pragma/site/src/components/organisms/StageItemCard.test.tsx:64, `expect(field?.classList.contains('stage-landscape:flex-col')).toBe(true)` | PASS |
| D03 | The same, for a card opened from the Channels tab | None. The test of D02 renders the card alone and reads a class, so it passes while the class does not apply on the page. **Failing case**: that of A03, with every test green | FAIL (blocking) |
| D04 | The list keeps its width beside a notch | `'leaves the notch of a phone on its side out of the width of the list'` at apps/pragma/site/src/routes/sessions/SessionGearPage.test.tsx:419, `toContain('calc(20rem+env(safe-area-inset-right))')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state on a server? | `git diff --stat adf025a6a..HEAD` lists four components, three tests, documents and a tally. None is a `*.service.ts`, a `*.repository.ts` or a `*.controller.ts` | PASS |

## Blocking findings

- A03 — On a phone on its side, a card opened from the Channels tab still writes "Nobo/dy".
- D03 — No test covers the card opened from the Channels tab.

## Non-blocking findings

None.

## Notes

- Row 53 ends with "Checked in two languages at six sizes". Which way was the card opened in that check? The Channels tab gives another result than the Gear tab.
- Commit `1306b04e2` dismisses A07 of the previous report, because no application holds a fixed control inside a transformed box that clips it. This run listed the `fixed` classes of the applications but did not check the parents of each one, so it neither confirms nor refutes the search.
- The coverage summary of C01 read `Unknown% ( 0/0 )`, so it says nothing about these files.

## Verdict: FAIL
