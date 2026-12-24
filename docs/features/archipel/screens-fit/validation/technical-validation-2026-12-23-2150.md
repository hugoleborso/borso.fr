# Technical validation — Every Archipel screen fits, with no unnecessary text (behaviour 14, names and chosen cards)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 7559ed27970ee046f2d81626f1becf58aaadea91
- Run at: 2026-12-23T21:42:51Z
- Round: 1
- Reviewed: 0b3b9e2cbb4c184093cbbc60c9aa1321d60c6920
- Touched workspaces: @borso-app/archipel, @borso/shared (Last Loop Lépin consumes the shared adapter)

The diff is one commit, `0b3b9e2cb`, read for Archipel and `packages/shared` only. The rows cover the sentences of the spec this commit changed, and the findings of the previous report. Paths are relative to `apps/archipel/site/src/` unless they start with `packages/`.

"Measured" means Chromium drawing the text in the real font files, at the width, size and line height the classes give. It is not the running app.

3 use cases routed to /visual-validation; out of scope for this report: the look of the dark rim on the wood, the look of the disabled pile, and no screen gaining a scroll.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B14, "No screen gains […] a cut title" | A title with hyphens or question marks is whole (blocking finding A01 of the previous report) | lib/text-room.utils.ts:39 | `const PARTS_WITH_THEIR_SPACE = /\s?[^\s?-]*[?-]?/g;`. Measured: of 8000 generated names with hyphens, 3000 with spaces and 1900 with question marks, none is cut. « DIMANCHE-MONTAGNARDS-GERMAIN » now gets three lines | PASS |
| A02 | Same | A title with another sign the browser breaks at is whole | lib/text-room.utils.ts:39 | The pattern knows only a space, `-` and `?`. Chromium also breaks after an en dash, a long dash, an ellipsis character and U+2010, and around an emoji. Failing cases, each given `two-lines` by `selectTitleFit(title, true)`, drawn 72 px high in a box of 48 px, so the last line is cut: « DIMANCHE–MONTAGNARDS–GERMAIN » (en dash), « Rush—MONTAGNARDSGRENOBLE » (long dash), « de…LesBatisseursduDimanche » (ellipsis character), « Les🎲LesBatisseursduDimanche ». Each should be `three-lines`. About 1 generated name in 100 with such a sign was cut, from a list weighted toward long words. Introduced: pre-existing, the same cause as the finding this commit fixes. Fix size: one file | FAIL (blocking) |
| A03 | Out of scope, names | « Voler une carte » writes a long word smaller, down to 12 px, and only a word too wide at 12 px breaks | organisms/steal-name.core.ts:12, StealSheet.tsx:58 | `CARD_PADDING_PIXELS = 8` matches `px-1`. Measured with three victims: « MONTMORENCY » is 94.7 px at 12 px in 103.7 px, whole. « GRANDCHAMPAGNE » is 118.6 px and breaks, as the spec says | PASS |
| A04 | Same | Same, for a word that fits at 12 px by a small margin | lib/text-room.utils.ts:24-34 | W is missing from the `figtree` widths, so it counts 1.15 em where it measures 0.96. Failing case: three victims at 375, « SCHWARTZMANN » (102.9 px at 12 px) and « WOJCIECHOWSKI » (102.4 px) fit in 103.7 px, but get `usual` and break at 14 px. Non-blocking: every letter stays drawn, and the spec accepts a break for a word barely wider. Introduced: pre-existing. Fix size: one line, a width for W | FAIL (non-blocking) |
| A05 | B14 | A chosen card has a dark rim, which shows on the wood and on a sheet | atoms/CardFace.tsx:27 | `'-translate-y-1.5 outline-2 outline-ink': isRaised`. Computed: 3.17 to 1 on the darkest wood, 4.19 on the lightest, 12.3 or more on a sheet | PASS |
| A06 | B14 | The pile of progress cards is disabled when it is empty | organisms/HandRow.tsx:51 | `disabled={isEmpty}`, from `kind === 'progress' && count === 0` at lib/game-hand.core.ts:198 | PASS |
| A07 | B14 | The two large tiles of the home screen keep rounded corners | atoms/table-button.variants.ts:57 | `'tile-large': 'h-28 min-w-0 flex-1 flex-col gap-3 rounded-field'` | PASS |
| A08 | B14 | A disabled button is flat and has no rim | styles/tokens.css, `off-face` | `background: var(--color-off);` replaces the brass gradient, and the shadow becomes one thin inset line | PASS |
| A09 | B14 | The seconds of a turn are in Fraunces | molecules/Stepper.tsx, organisms/CreateRulesScreen.tsx:139 | `{ 'font-display': !isWord }` and `isWord={settings.turnTimerSeconds === null}` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | Format clean | `pnpm exec oxfmt --check apps/archipel/site/src packages/shared/account-handling` | all files formatted | PASS |
| B03 | Type assertions limited, no `any` | `grep -nP` on the changed files | matches only in test titles | PASS |
| B04 | Typecheck | `pnpm --filter <pkg> run typecheck` for archipel, shared and last-loop-lepin | exit 0 three times | PASS |
| B05 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read in full | `it('draws the rim of a chosen card in the brass of the other chosen options'` at brass-rimmed-look.test.ts:84 now asserts `outline-ink`, which is not brass. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist: "a boolean name is not negated" (01-naming), finding B05 of the previous report | read in full | `const isCurrent = isStillTheClient();` at packages/shared/account-handling/browser/google-identity.adapter.ts:137 | PASS |
| B07 | Standards checklist, the other `reviewer` bullets | each changed source file read in full | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 7559ed27970ee046f2d81626f1becf58aaadea91 --coverage --reporter=verbose` | 0, 424 tests in 33 files, coverage 100 | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 7559ed27970ee046f2d81626f1becf58aaadea91 --reporter=verbose` | 0, 14 tests, `google-identity.adapter.test.ts` | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 7559ed27970ee046f2d81626f1becf58aaadea91 --reporter=verbose` | 0, 105 tests in 4 files | PASS |
| C04 | @borso-app/archipel | `scripts/mutate-changed.sh 7559ed27970ee046f2d81626f1becf58aaadea91 apps/archipel` | 0, 303 mutants killed, 0 survived | PASS |
| C05 | @borso/shared | `scripts/mutate-changed.sh 7559ed27970ee046f2d81626f1becf58aaadea91 packages/shared` | 0, 66 mutants killed, 0 survived | PASS |
| C06 | @borso-app/archipel | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C07 | archipel and shared | each `*.utils.ts` has its `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A title with hyphens takes the size that holds it | `gives « %s », too wide for the size of its length, a smaller one: %s` at molecules/screen-title.core.test.ts:28, with `['DIMANCHE-MONTAGNARDS-GERMAIN', 'three-lines']`: `expect(selectTitleFit(title, true)).toBe(fit)`. The signs of A02 have no case, counted there | PASS |
| D02 | A line breaks after a hyphen and a question mark | `breaks after a hyphen, and leaves the rest of that line empty` in lib/text-room.utils.test.ts: `expect(countWrappedLines(text, 'fraunces', roomEms)).toBe(lines)` | PASS |
| D03 | A long word is written smaller, down to 12 px | `writes a long word smaller on a phone rather than break it…` at organisms/StealSheet.test.tsx:62: `toStrictEqual(['text-label sm:text-sm', 'text-sm', 'text-xs sm:text-sm'])` | PASS |
| D04 | A word too wide at 12 px breaks | `writes « %s » in %d px at the %s size` in organisms/steal-name.core.test.ts, with `['GRANDCHAMPAGNE', deriveStealNameRoom(3), 'usual']`: `expect(selectStealNameSize(name, roomPixels)).toBe(size)` | PASS |
| D05 | A chosen card has a dark rim | brass-rimmed-look.test.ts:86: `toMatch(/outline-ink': isRaised/)` | PASS |
| D06 | The rim of a chosen card is at 3 to 1 or more on the wood and on a sheet | (none found) `keeps the rim that says « chosen » at 3 to 1 or more against %s` in atoms/raised-button.variants.test.ts measures `brass-rim` on paper only. Failing case: `--color-oak-deep` darkened to `#8a5a2c` puts the rim under 3 to 1 and no test fails. Non-blocking, because the shipped colours pass (A05). Test to add: `ink` against `oak-light`, `oak-deep` and the parchments | FAIL (non-blocking) |
| D07 | The empty pile of progress cards is disabled | `closes the pile of progress cards while it is empty` at organisms/HandRow.test.tsx:113: `expect(getButton(translate('progress.title')).disabled).toBe(true)` | PASS |
| D08 | The two large tiles keep rounded corners | `rounds every size of the shared button that draws a face` in brass-rimmed-look.test.ts: `expect(square).toStrictEqual([])` | PASS |
| D09 | A disabled button is flat | `writes a disabled label at 4.5 to 1 or more, on a flat face and with no fading` in atoms/raised-button.variants.test.ts: `toContain('background: var(--color-off);')` | PASS |
| D10 | The seconds of a turn are in Fraunces | `writes the points in the font of the big numbers, and a turn with no limit as a word` at organisms/CreateRulesScreen.test.tsx:107: `expect(readStepperClasses(translate('seconds', { count: 60 }))).toContain('font-display')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any write path? | `git diff --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |
| E02 | `initializedClientById` in packages/shared/account-handling/browser/google-identity.adapter.ts | Per-process state | One copy per browser page, stating no rule for the application. The commit renames one local constant beside it: `if (isCurrent) initializedClientById.delete(clientId);` | PASS |

## Blocking findings

- A02 — A group name with an en dash, a long dash, an ellipsis character or an emoji before a long word, such as « DIMANCHE–MONTAGNARDS–GERMAIN », is still cut after two lines at 375 px.

## Non-blocking findings

- A04 — « SCHWARTZMANN » and « WOJCIECHOWSKI » break in « Voler une carte » although they fit at 12 px, because W has no width in the Figtree table.
- B05 — A test title says a chosen card has a brass rim, and its assertion now says a dark one.
- D06 — No test measures the dark rim against the wood or the sheet.

## Notes

- A02 has the cause of the blocking finding of the previous report. The code lists by hand the places where a browser breaks a line. Could the lines be counted in a way that does not depend on that list, such as taking the larger of two counts, with and without a break at every sign that is neither a letter nor a digit? This idea was not tested.
- `isStackEmpty` answers false for an empty pile of development cards, and its test says so. Its sheet shows every kind, held or not, so it stays open. Would a name such as `opensEmptySheet` say what the function decides?
- The dark lines of the wood grain, 2 px wide, bring the rim to 2.83 to 1 at the very foot of the table (computed). Is the hand ever drawn that low?
- The brief passes a previous report with round 1. This report walks the whole diff and also re-checks its two findings, at A01 and B06.
- Not checked: the running app, a real phone, and Safari, which may break lines elsewhere than Chromium.

## Verdict: FAIL
