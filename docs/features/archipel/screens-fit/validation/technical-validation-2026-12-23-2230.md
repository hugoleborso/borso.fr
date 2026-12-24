# Technical validation — Every Archipel screen fits, with no unnecessary text (behaviour 14, names and the corner button)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 0b3b9e2cbb4c184093cbbc60c9aa1321d60c6920
- Run at: 2026-12-23T22:04:44Z
- Round: 2
- Reviewed: ec9b7052f2858e52c2d36eb7c46a15dbd1b434fb
- Touched workspaces: @borso-app/archipel

The diff is one commit, `ec9b7052f`. The rows cover the findings of round 1 and the sentences of the spec this commit changed. Paths are relative to `apps/archipel/site/src/` unless they start with `docs/`.

"Measured" means headless Chromium drawing the text in the real font files, in a copy of the header (359 px wide, 255 px for the title) or of the name in the steal card (103.67 px), at the sizes the classes give. It is not the running app. Emoji are drawn with Noto Color Emoji.

2 use cases routed to /visual-validation; out of scope for this report: the look of the flat corner button on the board, and no screen gaining a scroll when the header grows.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, names (new sentence) | "A title that still needs one more line makes the header taller", for a title on two lines or more | components/molecules/ScreenHeader.tsx:8, :23 | `'two-lines': 'text-xl font-semibold leading-6 wrap-anywhere'` and `<header className="flex min-h-12 shrink-0 items-center gap-2">`. Measured: a title given two lines that needs three makes the header 72 px high, and one that needs four makes it 96 px | PASS |
| A02 | Same, and B14 "No screen gains […] a cut title" | "so no sign it holds can cut it", for a title given one line | components/molecules/ScreenHeader.tsx:7 | `'one-line': 'text-title truncate leading-8'` still cuts, and the header cannot grow for it. Failing case: a group named « ⚽⚽⚽⚽⚽⚽⚽⚽⚽ » (nine balls) at 375 px. `selectTitleFit(title, true)` gives `one-line`, because an unknown sign counts 1.15 em. The title measures 257 px in 255, and Chromium draws eight balls and an ellipsis. Nine « ⭐ » or nine « ☕ » do the same, and so do four « ⸻ ». The screenshot of the measure shows the cut. Introduced: `truncate` is pre-existing, the sentence it breaks is of this commit. Fix size: one line, if a title beside a button wraps instead of truncating | FAIL (blocking) |
| A03 | Same | "the list under it shorter" | components/organisms/groups/GroupScreen.tsx:169, components/atoms/PageShell.tsx:16 | The page is `h-full min-h-0`, the header is `shrink-0` and the list is `relative flex min-h-0 flex-col gap-1 overflow-y-auto`, so the list gives the height | PASS |
| A04 | Same | "A word too wide at 12 px stays at 12 px and breaks" | components/organisms/steal-name.core.ts:28 | `?.size ?? 'smallest'`, with `smallest: 'text-xs'` at StealSheet.tsx:25. Measured: « GRANDCHAMPAGNE » breaks on two lines at 12 px | PASS |
| A05 | B14 | "A disabled button is flat and has no rim", for the button on the corner of the board | components/molecules/CornerButton.tsx:29-32 | `onPress === undefined ? 'off-face' : 'border-gold bg-go-raised text-go-ink shadow-button-go border-4'`. `disabled` reads the same condition, so the look and the state cannot differ | PASS |
| A06 | B14 | "the seconds of a turn in « Réglages »" are in Fraunces | docs/features/archipel/screens-fit/spec/spec.md:98 | The commit narrows the sentence to the setting and changes no code. Round 1 passed the setting (its row A09), so the clock of the board stays in Figtree | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a title with an en dash, a long dash, an ellipsis character or an emoji is cut after two lines | `ec9b7052f` components/molecules/ScreenHeader.tsx:8-10, :23. The three classes lose `line-clamp`. Measured: the four titles of the finding, and the two of the visual report, are drawn whole in a header of 72 px. A02 above is a different path, the title on one line | PASS |
| R02 | A04, « SCHWARTZMANN » and « WOJCIECHOWSKI » break although they fit at 12 px | `ec9b7052f` components/organisms/steal-name.core.ts:28. W still has no width in the table, but a word judged too wide now takes 12 px. Measured: both take one line, and so do « Konstantinopoulos » and « MARIECHRISTINE » | PASS |
| R03 | B05, a test title says a chosen card has a brass rim | `ec9b7052f` components/brass-rimmed-look.test.ts:84, `it('draws the rim of a chosen card in the dark ink that shows on the wood'` | PASS |
| R04 | D06, no test measures the dark rim on the wood or the sheet | `ec9b7052f` components/atoms/raised-button.variants.test.ts:119-127, `it.each(['oak-light', 'oak', 'oak-deep', 'parchment-light', 'parchment-deep'])` | PASS |

The commit message dismisses no finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <11 changed files>` | exit 0, no output | PASS |
| B02 | Format clean | `pnpm exec oxfmt --check apps/archipel/site/src` | exit 0 | PASS |
| B03 | Type assertions limited, no `any` | `grep -nP` on the changed files | matches only in test titles | PASS |
| B04 | Typecheck | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B05 | Standards checklist, the `reviewer` bullets | the five changed source files read in full, with the blueprints `molecule-presentational` and `organism-presentational` | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 0b3b9e2cbb4c184093cbbc60c9aa1321d60c6920 --coverage --reporter=verbose` | 0, 221 tests in 20 files, coverage 100. The run includes `steal-name.core`, `StealSheet`, `BoardStage`, `shared-surfaces`, `raised-button.variants` and `brass-rimmed-look` | PASS |
| C02 | @borso-app/archipel | `scripts/mutate-changed.sh 0b3b9e2cbb4c184093cbbc60c9aa1321d60c6920 apps/archipel` | 0, 17 mutants killed, 0 survived | PASS |
| C03 | @borso-app/archipel | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/archipel | each `*.utils.ts` of the site has its `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The header can grow past 48 px | `draws one 48 px row with the round back button and a 23 px title` at components/shared-surfaces.test.tsx:105: `expect(classesOf(header)).toContain('min-h-12')` | PASS |
| D02 | A title that needs one more line is not cut | (none found) Red probe: with `line-clamp-2`, `line-clamp-3` and `line-clamp-4` put back in `ScreenHeader.tsx`, all 1013 tests under `components/` pass, so the defect of round 1 could return unseen. Non-blocking, because the shipped classes hold no clamp. Test to add: `not.toMatch(/truncate\|line-clamp/)` on the `h1` beside a button, as `whole-names.test.tsx:39` does for names. It would also hold A02 | FAIL (non-blocking) |
| D03 | A word too wide at 12 px stays at 12 px | `writes « %s » in %d px at the %s size` at components/organisms/steal-name.core.test.ts:25, with `['GRANDCHAMPAGNE', deriveStealNameRoom(3), 'smallest']`: `expect(selectStealNameSize(name, roomPixels)).toBe(size)` | PASS |
| D04 | A long word is written smaller at every width | `writes a long word smaller rather than break it, and the other names as usual` at components/organisms/StealSheet.test.tsx:69: `toStrictEqual(['text-label', 'text-sm', 'text-xs'])` | PASS |
| D05 | The disabled corner button is flat and has no rim | `leaves the corner inert while waiting on someone else` at components/organisms/BoardStage.test.tsx:111: `toContain('off-face')` and `not.toMatch(/border\|shadow/)` | PASS |
| D06 | The rim of a chosen card is at 3 to 1 or more on the wood and on a sheet | `keeps the rim of a chosen card at 3 to 1 or more against %s` at components/atoms/raised-button.variants.test.ts:120: `measureContrast(readToken('ink'), readToken(surface))` against `AA_STATE_CONTRAST` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and kept state | Any? | `git diff --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts` and no file under `api/`. The diff adds no module-level variable | PASS |

## Blocking findings

- A02 — A group named with nine emoji such as « ⚽ » is cut on its single line at 375 px, although the spec now says no sign can cut a title.

## Non-blocking findings

- D02 — No test fails if the clamp that cut titles in round 1 comes back.

## Notes

- A02 depends on the emoji font of the device. It was measured with Noto Color Emoji, and an iPhone, which has its own, was not measured. The case with « ⸻ » overshoots by 21 px or more.
- Not checked: the running app, a real phone and Safari.

## Verdict: FAIL
