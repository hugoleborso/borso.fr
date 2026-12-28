# Technical validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen, by design)
- Branch: claude/lessons-from-pr-622
- Base: b087d57b3ac2c477b30f886afbb095331f0d9106
- Run at: 2026-12-28T02:50:29Z
- Round: 2
- Reviewed: 4e8e0e2252caabc264634ef70327c517058ea75c
- Touched workspaces: `apps/archipel`, `apps/skull-king`, `apps/last-loop-lepin`, root tooling (`scripts/`)

This round reads `631e8b385..4e8e0e225`, two commits, and re-checks the findings of [`technical-validation-2026-12-28-0127.md`](./technical-validation-2026-12-28-0127.md). The other rows stand in the earlier reports. No commit dismisses a finding. The fix adds behaviours 12 and 13 to the spec and widens 1, 2 and 7, so those sentences get rows. 4 use cases routed to /visual-validation; out of scope for this report.

One finding is outside the files of the fix, in Pragma. It is here because the fix changed inventory row 24 to say the nine applications were checked, and because it is the same defect as A01 of round 1, which that round missed.

**How sizes were read.** A temporary probe in the walk of `pnpm screens` wrote the computed `font-size` of each visible text on the six sizes, for Archipel, Skull King, Last Loop and Pragma. Every probe and planted defect was put back, and `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2 | "in each application, with no second size for a narrow phone" | apps/pragma/site/src/routes/catalog/CatalogPage.tsx:111 | `className="max-[22rem]:[&_h1]:text-title"`. The title « Morceaux » of `/catalog` is 30 px at 375x553 and 19 px at 320x568, which is 63.3 % where the spec says 85.3 % (25.6 px). Pragma's other `text-display` titles read at both sizes, such as « Groupe » and « Bars », are 25.6 px. It is none of the three texts the spec exempts. With the line removed, `pnpm screens pragma --only '^/catalog$'` prints `no defect`. Introduced: the step is pre-existing (#622), the scale under it is this branch's. Fix size: one line | FAIL (blocking) |
| A02 | 6 | "It refuses a second, narrow-phone size on a large text" | scripts/check-stylesheet-contents.sh:307, 314 | The check passes on the tree while A01 is in it. `$narrow_step` must touch `type-`, `text-…xl` or `$small_text`, so a size set on a child (`max-[22rem]:[&_h1]:text-title`) or through a named token (`text-title`) is not read. Planted, these also exit 0: `narrow:text-lg text-xl` (small size first), `clsx('type-26', { 'narrow:text-base': isLong })` (the form this fix removed from RushOfferBar.tsx), `type-26 max-sm:text-base` and `text-xl narrow:text-[min(1rem,4vw)]`. No test covers any of them. Fix size: one file | FAIL (blocking) |
| A03 | 1, 2 | Archipel's clock follows the scale | TurnClock.tsx:15 | `rounded-tile type-22 shadow-tile`. « 1:30 » in « rush, crossed offers »: 22 px at 375, 18.77 at 320 | PASS |
| A04 | 1 | An offer of three kinds follows its room | RushOfferBar.tsx:43, 58 | `'text-[min(1.625rem,14cqi)]'` in `@container flex min-w-0 flex-1`. 26 px on the four phone sizes from 375 wide, 19.88 at 320, 24.64 or 26 at 1280 | PASS |
| A05 | 1 | The invitation code is "58 px in place of 60 at 375" | InviteScreen.tsx:49 | `text-[min(3.75rem,calc((100vw-5.75rem)/4.85))]`: 58.35 px at 375, 60 from 390 | PASS |
| A06 | 12 | The points of a round stay inside their cell on every size | ScoreCell.tsx:21, PointsText.tsx:12 | `@container` and `text-[min(1rem,38cqi)]`. « +530 » is 36.6 px in 37.3 at 320, 41.4 in 44.1 at 375. « +570 », the most a round can give by `scoring.core.ts`, has the same width of digits | PASS |
| A07 | 13 | A birth date stays inside its field | date-picker-styles.ts:19 | `-mb-0.5 -ml-1 flex size-11`. At 320 the year « 1992 » ends at 115 px, and its input at 117 | PASS |
| A08 | 13 | « Choisir un fichier » stays inside its field | EditionFormFields.tsx:109 | `short:grid-cols-[minmax(0,84px)_minmax(94px,1fr)]`. At 320 in a new edition the text goes from 112 to 162.4 px, in a field from 90 to 184 | PASS |
| A09 | 7 | The walk names a text wider than the row that holds its box | scripts/screens/layout-scan.ts:302-314 | `for (const box of isGrownItem ? [block, row] : [block])`. With `text-base` put back in PointsText, the walk names « +530 », 41 px in 37. CI named the birth date and the file button on `f36388e34`, before their fix | PASS |
| A10 | 2 | "A text under 20 px keeps its size" | PointsText.tsx:12 | With eight players, the points of a round are 16 px at 375 and 14.16 px at 320. Behaviour 12 needs it, and behaviour 2 exempts only the texts of behaviour 1. The code is right and the sentence is not. Fix size: one line of the spec | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, Archipel's clock | `f36388e34` TurnClock.tsx:15, measured in A03 | PASS |
| R02 | A02, four planted pairs accepted | `f36388e34` check-stylesheet-contents.sh:307. `text-xl max-[22rem]:text-lg`, `text-xl narrow:text-lg`, `text-3xl narrow:text-base` and `type-26 narrow:text-[19px]` each exit 1 now. The five sizes the branch removed would all be refused. What still passes is A02 above | PASS |
| R03 | D06, no test of a small second size | `f36388e34` check-stylesheet-contents.test.ts:79, `a small second step`. It fails when the new pattern is taken out | PASS |

The non-blocking B05, B06 and B07 of round 1 are fixed too. With `text-4xl` in RankingTile.tsx, the walk names « 4740 », 93 px in 80. `<p style="font-size: 40px">` and `font-size: 3em }` exit 1. « WWWW » and its share button end at about 304 px on a screen of 320, which is the margin. B04 comes back as B04 below.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint`; `typecheck` in the three applications; `pnpm run typecheck:tooling` | exit 0 for each | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | The diff read in full | None added | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The seven changed files of `apps/*/site` read in full. `ScoreCell` compared with the blueprint it now names, `atom-text-sized-by-its-box` | No finding | PASS |
| B04 | "Verify before asserting" (CLAUDE.md) | The records changed by the fix against the tree | inventory.md, row 24: « Five large texts », checked on « the nine applications, by the check ». The dantotsu: « Those sizes are gone, and the check refuses a new one ». Pragma holds a sixth, and the check does not see it. Introduced: this branch; Fix size: two lines, with A01 and A02 | FAIL (non-blocking) |

## C. Tests pass

`scripts/pre-push-passed.sh 631e8b38…` printed nothing and exited 1, so the runs below are this review's. `<sha>` is `631e8b385dd9a947d29f6b8e546ac764a1fb872e`. Each application ran `pnpm --filter <pkg> run test:core --changed <sha> --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, @borso-app/skull-king, @borso-app/last-loop-lepin | `test:core`, as above | 0 for each: 31 files and 665 tests in all | PASS |
| C02 | root tooling | `pnpm exec vitest run --changed <sha> --reporter=verbose`, which runs `scripts/check-stylesheet-contents.test.ts` | 0, 24 tests | PASS |
| C03 | the measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 100 tests | PASS |
| C04 | the three applications and Pragma | `pnpm screens <app>` | 0, `no defect` four times: archipel 3168 measures, skull-king 1236, last-loop-lepin 3744, pragma 7038 | PASS |
| C05 | the five other applications | `screens` jobs of CI run 52208418056, on `f36388e34`. The commit after it changes Last Loop and documents only | success for each | PASS |
| C06 | e2e | not run: no api/ or domain/ file changed | none | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1 and 2: sizes at 375 and at 320 | routed to /visual-validation | routed |
| D02 | 6: a second narrow size under 20 px, after the large one in the same string | `refuses a large fixed text in a small second step`, scripts/check-stylesheet-contents.test.ts:79: `expect(status).toBe(1)`. The forms it does not cover are in A02 | PASS |
| D03 | 6: a fixed size in a `style` attribute | `refuses a large fixed text in a style of its own`, same file:77, same assertion | PASS |
| D04 | 7: a text wider than the row that holds its box | `names wider than its box for a centred score whose own box grew past its tile`, scripts/screens/layout-scan.browser.test.ts:215. It fails when the row is taken out of the measure | PASS |
| D05 | 1: an offer of three kinds takes its size from its room | RushOfferBar.test.tsx:66: `expect(readSize()).toContain('cqi')`. The walk now opens « rush offer, three kinds » | PASS |
| D06 | 12 and 13: points, birth date and file button inside their box | routed to /visual-validation. `pnpm screens` also names each one when its fix is absent, as A09 shows | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database and API state | Does this diff write any? | `git log --stat <sha>..HEAD` lists no file under an `api/` or a `domain/`, and no service, repository or controller | PASS |

## Blocking findings

- A01 — Pragma's catalogue title still has a second size for a narrow phone: 19 px at 320 px wide, where the spec gives 25.6.
- A02 — The check does not see that size, nor a small size written before the large one or in another string.

## Non-blocking findings

- A10 — Behaviour 2 says a text under 20 px keeps its size, and the points of behaviour 12 go from 16 to 14 px.
- B04 — The inventory and the dantotsu say the nine applications were checked and hold no such size.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A pattern over one line cannot see a pair split over two strings. Should behaviour 6 say what the check reads, and leave the rest to a measure of sizes at 320 and 375 in `pnpm screens`? That measure would have named the five sizes and this sixth one.
- CI run 52208418056 on `f36388e34` is red for two reasons. `screens (last-loop-lepin)` named the four defects `4e8e0e225` fixes. `history-and-types` fails at `check-feature-records.ts`, because the newest technical and visual reports say FAIL. When this review listed the runs, there was none for `4e8e0e225`.

## Verdict: FAIL
