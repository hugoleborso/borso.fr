# Technical validation — Every Archipel screen fits, with no unnecessary text (behaviour 14, names with digits and titles on one line)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: ec9b7052f2858e52c2d36eb7c46a15dbd1b434fb
- Run at: 2026-12-23T22:19:52Z
- Round: 1
- Reviewed: f475bc7bc79f0875adbfa04c0e2e26583c3f21a4
- Touched workspaces: @borso-app/archipel. The diff also changes `apps/pragma`, which the brief leaves out, so nothing here speaks for it.

The Archipel part of the diff is one commit, `13323a421`. Rows cover the sentences of the spec that commit changes or serves. The brief says round 1 and also passes a previous report, so its two findings are checked again below. Paths are relative to `apps/archipel/site/src/` unless they start with `docs/` or `apps/`.

"Measured" means headless Chromium drawing the text with the real font files (Figtree 400, Fraunces 600) in a copy of the header (359 px wide, 255 px for the title) or of the name in the steal card with three victims (103.67 px), at the sizes the classes give. It is not the running app. Emoji are drawn with Noto Color Emoji.

1 use case routed to /visual-validation; out of scope for this report: no screen gaining a scroll when a title of one line wraps and the header grows to 64 px.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Out of scope, names | "A title that still needs one more line makes the header taller […] so no sign it holds can cut it", for a title given one line | components/molecules/ScreenHeader.tsx:7, :23 | `'one-line': 'text-title leading-8 wrap-anywhere'` and `flex min-h-12 shrink-0`. Measured: nine « ⚽ », « ⭐ » or « ☕ » and four « ⸻ » are whole on two lines, in a header of 64 px. No title measured is wider than its room | PASS |
| A02 | Out of scope, names | "« Voler une carte » writes a long word smaller rather than break it, down to 12 px", for a name that ends in digits | components/organisms/steal-name.core.ts:25-29, lib/text-room.utils.ts:30 | `{ ems: 0.65, letters: '#$&*+-0123456789<=>EPRSTZbdgpq~' }`. Measured: « Christophe1991 » takes 13 px and 97.0 px, « Catherine75011 » takes 12 px and 90.0 px, each on one line | PASS |
| A03 | Same | Same, for a name with a hyphen between an accented letter and digits | lib/text-room.utils.ts:43 | `const UNBREAKABLE_PARTS = /[^\s?-]+[?-]?/g` ends a part at every hyphen, but Chromium does not break between « é- » and a digit. Failing case: a victim named « Bartholomé-1991 », three victims, 375 px. `selectStealNameSize` gives `usual`, the name is 113.2 px wide at 14 px in 103.67, and Chromium draws « Bartholomé-19 / 91 ». At 12 px it is 97.0 px and whole. « Christophe-1991 » is not affected, because Chromium breaks it after the hyphen. Introduced: pre-existing pattern, on a claim this commit repairs. Fix size: one file | FAIL (blocking) |
| A04 | Same | Same, for a name of letters the new table counts too narrow | lib/text-room.utils.ts:23-25 | `{ ems: 0.35, letters: '\\`ft\|' }`. The commit says the widths are rounded up. Seven are rounded down against the font: t 0.378 for 0.35, f 0.369 for 0.35, j 0.269 for 0.25, G 0.760 and H 0.751 for 0.75, `^` 0.551 for 0.5, `\` 0.389 for 0.35. Failing case: a victim named with twenty « t », three victims, 375 px. The name gets 14 px, is 105.8 px wide in 103.67, and leaves its last letter on a second line. At 12 px it is 90.7 px and whole. Introduced: the table is of this branch. Fix size: one file | FAIL (blocking) |
| A05 | Same | "A word too wide at 12 px stays at 12 px and breaks" | components/organisms/steal-name.core.ts:28 | `?.size ?? 'smallest'`. Measured: « GRANDCHAMPAGNE » is 118.6 px at 12 px and breaks there | PASS |
| A06 | B14 | "the seconds of a turn in « Nouvelle partie »" are in Fraunces | components/organisms/CreateRulesScreen.tsx:137, components/molecules/Stepper.tsx:37 | `t('seconds', { count: settings.turnTimerSeconds })` in a `Stepper` whose value has `{ 'font-display': !isWord }`. The screen is titled « Nouvelle partie » in `i18n/fr/lobby.json:57`, so the sentence now names the right one | PASS |

## Findings of the previous report

| # | Previous row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a group named with nine « ⚽ » is cut on its single line | `13323a421` components/molecules/ScreenHeader.tsx:7. Measured whole, see A01 | PASS |
| R02 | D02, no test fails if the clamp comes back | `13323a421` components/shared-surfaces.test.tsx:138. Red probe: with `truncate` put back on the title of one line, three tests fail, in `shared-surfaces.test.tsx` and `whole-names.test.tsx` | PASS |

The commit message dismisses no finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <7 changed files>` | exit 0, no output | PASS |
| B02 | Format clean | `pnpm exec oxfmt --check apps/archipel/site/src` | exit 0 | PASS |
| B03 | Type assertions limited, no `any` | `grep -nP` on the 7 changed files | matches only in test titles | PASS |
| B04 | Typecheck | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B05 | Standards checklist, the `reviewer` bullets | `ScreenHeader.tsx` and `text-room.utils.ts` read in full, with the blueprints `molecule-presentational` and `utils-pure-module` | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed ec9b7052f2858e52c2d36eb7c46a15dbd1b434fb --coverage --reporter=verbose` | 0, 233 tests in 20 files, coverage 100. The run includes `text-room.utils`, `steal-name.core`, `screen-title.core`, `StealSheet`, `shared-surfaces` and `whole-names` | PASS |
| C02 | @borso-app/archipel | `scripts/mutate-changed.sh ec9b7052f2858e52c2d36eb7c46a15dbd1b434fb apps/archipel` | 0, 53 mutants killed, 0 survived | PASS |
| C03 | @borso-app/archipel | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C04 | @borso-app/archipel | each `*.utils.ts` has its `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A title is never cut, on one line or more | `writes a title that %s` at components/shared-surfaces.test.tsx:128: `expect(header.querySelector('h1')?.className).not.toMatch(/truncate\|line-clamp/)` at :138, for a title of one, two and three lines and one with no button | PASS |
| D02 | A name that ends in digits is written smaller rather than broken | `writes « %s » in %d px at the %s size` at components/organisms/steal-name.core.test.ts:28, with `['Christophe1991', deriveStealNameRoom(3), 'small']`: `expect(selectStealNameSize(name, roomPixels)).toBe(size)`. Also `StealSheet.test.tsx:62`: `toStrictEqual(['text-label', 'text-sm', 'text-xs'])` | PASS |
| D03 | The same, with a hyphen between an accented letter and digits | (none found) No case of `text-room.utils.test.ts` or `steal-name.core.test.ts` puts a digit after a hyphen. Same defect as A03. Test to add: `['Bartholomé-1991', deriveStealNameRoom(3), 'smallest']` | FAIL (blocking) |
| D04 | A word too wide at 12 px stays at 12 px | Same test, with `['GRANDCHAMPAGNE', deriveStealNameRoom(3), 'smallest']` | PASS |
| D05 | The seconds of a turn are in Fraunces on « Nouvelle partie » | `writes the points in the font of the big numbers, and a turn with no limit as a word` at components/organisms/CreateRulesScreen.test.tsx:101: `expect(readStepperClasses(translate('seconds', { count: 60 }))).toContain('font-display')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and kept state | Any? | `git diff --name-status` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts` of Archipel and no file under its `api/`. The commit adds no module-level variable | PASS |

## Blocking findings

- A03 — « Bartholomé-1991 » breaks inside its number at 14 px in « Voler une carte », although it fits at 12 px.
- A04 — Seven widths of the new table are below the font, so a name made mostly of « t » breaks at 14 px although it fits at 12 px.
- D03 — No test holds the case of A03.

## Non-blocking findings

None.

## Notes

- How likely A03 and A04 are: of 3283 names built from words, numbers and suffixes, with three victims, one broke while it fits at 12 px, « Bartholomé-1991 ». With two victims none did. No likely name was found for A04, only a repeated letter. It is blocking because the spec sentence has no exception and the commit says the widths are rounded up.
- Of the same 3283 names, 422 are written one size smaller than they need with three victims. « Bartholomé Grandchampagn » is at 12 px and would be whole at 13 px (97.0 px in 103.67). The spec sets no rule against it. Is it wanted? Several widths are well above the font, such as « A » 0.75 for 0.677 and « - » 0.65 for 0.417.
- A non-breaking space in a name behaves like A03: the pattern counts it as a break and Chromium does not. « Hugo Christophe75 » with one is too wide at 12 px too, so no failing case was measured.
- Not checked: the running app, a real phone, and Safari, whose line breaks may differ from Chromium's.

## Verdict: FAIL
