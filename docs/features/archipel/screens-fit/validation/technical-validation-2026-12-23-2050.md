# Technical validation — Every Archipel screen fits, with no unnecessary text (behaviour 14, second round)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 2b2a4c7f340eddcc538de6e36377bfb16f05190e
- Run at: 2026-12-23T20:55:57Z
- Round: 2
- Reviewed: 7559ed27970ee046f2d81626f1becf58aaadea91
- Touched workspaces: @borso-app/archipel, @borso/shared (Last Loop Lépin consumes the shared adapter)

Only the Archipel part of the diff is read. Its two commits are `391bada9e` and `7559ed279`. The Pragma and Talos commits, and `scripts/vitest-jsdom-missing-apis.js` that serves them, are left out. Paths under *Code* are relative to `apps/archipel/site/src/` unless they start with `packages/`.

"Measured" means Chromium at 375 px on the CSS of `vite build`, with the class strings of the components, not the running app.

4 use cases routed to /visual-validation; out of scope for this report: no screen gains a scroll, the look of the rims, the drawn ring and check of a chosen colour, and Google's own final button.

## A. Correctness vs spec

New claims of the fix commits only.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, titles | A title too wide for its size takes the next smaller one, down to four lines, and no title is cut (behaviour 14) | lib/text-room.utils.ts `countWrappedLines`, used by components/molecules/screen-title.core.ts | `text.split(' ')` splits on spaces only, then a word wider than a line is cut at the exact end of the line. The browser also breaks after a hyphen and leaves the rest of that line empty, so it can need one line more than counted. Failing case: a group named « DIMANCHE-MONTAGNARDS-GERMAIN » (28 characters) gets `two-lines`. Measured in the 255 px beside the button, the text is 72 px high in a box of 48 px, so « GERMAIN » is cut. « Voyageurs-MONTAGNARDS-MMMMMM » and « WWWWWW-WWWWWW-WWWWWW » are cut too. Test to add: `selectTitleFit('DIMANCHE-MONTAGNARDS-GERMAIN', true)` is `'three-lines'`. Fix size: one file, count a part ended by a hyphen as a word with no space after it | FAIL (blocking) |
| A02 | Same | Titles without a hyphen fit | same | 2522 generated names of 9 to 40 characters joined by spaces, none cut. 95 printable characters and 19 accented or special ones, none wider than its estimate in either font. All measured | PASS |
| A03 | Out of scope, names | « Voler une carte » writes a long word smaller rather than break it | components/organisms/steal-name.core.ts, StealSheet.tsx | `NAME_STEPS.find(({ letterPixels }) => ems * letterPixels <= roomPixels)?.size ?? 'usual'`. Measured: « Grandchampagn » whole at 12 px, « Constantinople » whole at 13 px. A word too wide at 12 px wraps, see Notes | PASS |
| A04 | B14 | A tile, a row and a panel carry a brass rim only when chosen | components/molecules/BuildTile.tsx:40 | `isChosen ? 'brass-fill' : 'bg-parchment shadow-button border-parchment-edge/40'` | PASS |
| A05 | B14 | « Compte », the log strip and the Cities improvement pills are brass buttons | components/organisms/HomeScreen.tsx:61, GameDock.tsx:177, cities/ImprovementRow.tsx:46 | `brass-button face-paper` on each of the three | PASS |
| A06 | B14 | The rim of a chosen card reads at 3 to 1 or more | components/atoms/CardFace.tsx:27 | `'-translate-y-1.5 outline-2 outline-brass-rim': isRaised`, the token D06 of round 1 measures | PASS |
| A07 | B14 | A turn with no limit is a word, so it is in Figtree | components/molecules/Stepper.tsx, organisms/CreateRulesScreen.tsx:139 | `{ 'font-display': !isWord }` and `isWord={settings.turnTimerSeconds === null}` | PASS |
| A08 | B14 | No text runs into the curved end of its field | components/atoms/account/AccountField.tsx:41 | `trailing === undefined ? 'pr-4' : 'pr-0.5'`, and `px-[17px]` in TextField.tsx | PASS |
| A09 | B14 | The initial of a player with no colour reads at 4.5 to 1 | components/atoms/history/SeatDisc.tsx:36 | `'bg-shoal-near border-oak-deep text-ink'` | PASS |
| A10 | B14 | The board keeps one frame | components/organisms/Board.tsx:90 | `border-frame-wood shadow-frame rounded-panel`, the only component that draws `shadow-frame` | PASS |
| A11 | Commit `391bada9e` | A Google script of a language already left never starts its client | packages/shared/account-handling/browser/google-identity.adapter.ts | `if (!isStillTheClient()) return null;` before `googleIdentity.initialize`. This answers the round-1 question on two languages in flight | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07, disabled labels | `391bada9e` styles/tokens.css, BuildTile.tsx:39, OfferAnswerButton.tsx:40: `off-face` replaces the fade. Measured on both: background `rgb(230, 217, 185)`, text `rgb(109, 82, 51)`, opacity 1, the pair the token test holds at 4.5 to 1. The six player colours are held by a new test. With either fade put back, `turns off a build and an offer answer on the flat face, with no fading` fails | PASS |
| R02 | A16, focus of `TextField` | `391bada9e` TextField.tsx:31, `outline-none` removed. Measured once focused: `solid 2px rgb(42, 125, 151)`. With `outline-none` put back, `cancels the outline of no element that draws its focus with one` fails | PASS |
| R03 | D09, language asked of Google | `391bada9e` organisms/account/GoogleButton.test.tsx:31-39. With `scriptLanguage` deleted from GoogleButton.tsx, the test fails | PASS |
| R04 | A05, points and codes in Figtree | `391bada9e`. The typed code and the points of the winner are in Fraunces. The spec now exempts points without a coin in a column or on a chart line, because the figures of Fraunces do not share one width. That reason holds: with `tabular-nums` on, its ten digits measure from 46.9 to 67.5 px at 100 px | PASS |
| R05 | B05, dashed edge of a chosen planned tile | `391bada9e` BuildTile.tsx:41. Measured: `dashed 2px rgb(138, 98, 16)`. With the transparent edge put back, `draws the dashed edge of a planned build…` fails | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | Format clean | `pnpm exec oxfmt --check <changed-files>` | exit 0 | PASS |
| B03 | Type assertions limited, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the changed files | matches only in test titles | PASS |
| B04 | Typecheck | `pnpm --filter <pkg> run typecheck` for archipel, shared and last-loop-lepin | exit 0 three times | PASS |
| B05 | Standards checklist: "a boolean name is not negated" | fix diff read | `const isUnreplaced = isStillTheClient();` at packages/shared/account-handling/browser/google-identity.adapter.ts:137. It gives a second, negated name to `isStillTheClient`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist, the other `reviewer` bullets | fix diff read against them | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm run test:core --changed 2b2a4c7f340eddcc538de6e36377bfb16f05190e --coverage --reporter=verbose` | 0, 373 tests in 39 files, coverage 100, `screen-title.core.test.ts`, `steal-name.core.test.ts`, `text-room.utils.test.ts` and `GoogleButton.test.tsx` among them | PASS |
| C02 | @borso/shared | `pnpm exec vitest run --changed <reviewed-sha> --reporter=verbose` | 0, 14 tests, `google-identity.adapter.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <reviewed-sha> --reporter=verbose` | 0, 105 tests in 4 files | PASS |
| C04 | @borso-app/archipel | `scripts/mutate-changed.sh <reviewed-sha> apps/archipel` | 0, 74 mutants killed, 0 survived | PASS |
| C05 | @borso/shared | `scripts/mutate-changed.sh <reviewed-sha> packages/shared` | 0, 66 mutants killed, 0 survived | PASS |
| C06 | @borso-app/archipel | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | both | each `*.utils.ts` has its `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

New claims of the fix commits only.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A title too wide for its size takes a smaller one | `gives « %s », too wide for the size of its length, a smaller one: %s` in components/molecules/screen-title.core.test.ts: `expect(selectTitleFit(title, true)).toBe(fit)`. No case holds a hyphen, which is counted at A01 | PASS |
| D02 | A long word of « Voler une carte » is written smaller | `writes a long word smaller on a phone rather than break it…` in components/organisms/StealSheet.test.tsx: `toStrictEqual(['text-xs sm:text-sm', 'text-sm', 'text-label sm:text-sm'])` | PASS |
| D03 | A tile carries brass only when chosen | `rims a build in brass only once it is chosen` in components/organisms/GameBottomRow.test.tsx: `not.toContain('brass')` | PASS |
| D04 | A round ivory button has a brass rim | `gives the brass rim to every round button that draws an ivory face` in components/brass-rimmed-look.test.ts: `expect(rimless).toStrictEqual([])` | PASS |
| D05 | A chosen card has the brass rim | `draws the rim of a chosen card in the brass of the other chosen options` in brass-rimmed-look.test.ts: `toMatch(/outline-brass-rim': isRaised/)` | PASS |
| D06 | A field shows a mark when focused | `draws the focus mark of a field at 3 to 1 or more against %s` in components/atoms/raised-button.variants.test.ts: `toBeGreaterThanOrEqual(AA_STATE_CONTRAST)`, and R02 | PASS |
| D07 | A turn with no limit is in Figtree, a number in Fraunces | `writes the points in the font of the big numbers, and a turn with no limit as a word` in components/organisms/CreateRulesScreen.test.tsx: `not.toContain('font-display')` | PASS |
| D08 | No text runs into the curved end of its field | `keeps a long address as far from the curved end…` in components/atoms/account/AccountField.test.tsx: `arrayContaining(['pl-4', 'pr-4'])` | PASS |
| D09 | An initial reads on the disc with no colour | `writes an initial at 4.5 to 1 or more on the disc of a player with no colour` in raised-button.variants.test.ts: `toBeGreaterThanOrEqual(AA_TEXT_CONTRAST)` | PASS |
| D10 | A replaced language never starts its client | `never initialises the client for a mount whose language was replaced…` in packages/shared/account-handling/browser/google-identity.adapter.test.ts: `expect(googleIdentity.initialize).toHaveBeenCalledTimes(1)` | PASS |
| D11 | The board keeps one frame | **structural:** components/organisms/Board.tsx:90 is the only component that draws `shadow-frame` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any write path? | The Archipel part of `git diff --stat` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |
| E02 | `initializedClientById` in google-identity.adapter.ts | Per-process state | One copy per browser page, stating no rule for the application. A replaced client is refused by `initializedClientById.get(clientId) === client`, tested at D10 | PASS |

## Blocking findings

- A01 — A group name of hyphenated wide words, such as « DIMANCHE-MONTAGNARDS-GERMAIN », is still cut after two lines at 375 px, because the line count ignores the break after a hyphen.

## Non-blocking findings

- B05 — `isUnreplaced` is a negated second name for `isStillTheClient`.

## Notes

- A01 is narrow. Of 2487 generated names with hyphens, drawn from a word list weighted toward wide capitals, 3 were cut. All three hold a wide word between two hyphens. The usual mixed-case names tried were whole.
- Spec incomplete: in « Voler une carte » a word too wide even at 12 px goes back to 14 px and breaks, as « Grandchampa » then « gne ». The test `['kk', 11, 'usual']` shows it is chosen. The spec says only that a long word is written smaller rather than broken. Should it name this case?
- Not checked: the running app, a real phone and Google's own button.

## Verdict: FAIL
