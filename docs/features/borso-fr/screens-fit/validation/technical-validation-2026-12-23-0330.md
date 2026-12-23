# Technical validation — Every borso.fr screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, none by design); files taken from the diff
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T03:32:59+00:00
- Round: 1
- Reviewed: 531661ff25f92b0051a4c8171234a68ff4f65b5d
- Touched workspaces: `@borso-app/borso-fr`. The branch's other workspaces have their own reports and are not graded here.

The spec is in the short form, so categories A and D are built from *Behaviours*. 8 claims routed to `/visual-validation`; they are marked in category D. Paths below are relative to `apps/borso-fr/site/src/` unless they start with `apps/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Title, three tabs, the controls of the chosen tab, then *Compose* and *Download* | components/organisms/StudioRail.tsx:108, 119, 126, 185, 205, 226, 239 | `options={STUDIO_SECTIONS.map((candidate) => ({` then `{isCompositionShown ? (`, `{isPaletteShown ? (`, `{isAnimationShown ? (`, and both buttons outside the three conditions | PASS |
| A02 | Behaviour 1 | Opens on *Composition* | components/organisms/StudioRail.tsx:94 | `useState<StudioSection>('composition')` | PASS |
| A03 | Behaviour 1, Product choices | The tabs use the segmented buttons the panel already has | components/atoms/SegmentedControl.tsx, components/organisms/StudioRail.tsx | `three: 'grid-cols-[repeat(3,1fr)]'` and `<SegmentedControl layout="three"` | PASS |
| A04 | Behaviour 1 | The panel no longer scrolls inside itself, and controls declare 44 px | components/organisms/StudioRail.tsx, components/atoms/SegmentedControl.tsx, components/atoms/ReadOnlySwatch.tsx:2 | `max-h-[88dvh] overflow-y-auto` is gone from `RAIL_CLASS_NAME`; `min-h-11` on the segments, the sliders, both buttons and the swatches | PASS |
| A05 | Product choices | The two paragraphs go, the hint under the painting stays | components/organisms/CompositionStage.tsx:94, 101 (unchanged) | `{t('mondrian.stage.hint-fine-before')}` and `{t('mondrian.stage.hint-coarse')}`; both `<p>` elements are removed from `StudioRail.tsx` | PASS |
| A06 | Behaviour 2 | *Close* becomes 44 px | apps/borso-fr/site/index.html, `#date-request-close` | `class="mt-7 min-h-11 cursor-pointer` | PASS |
| A07 | Behaviour 3 | The seven texts read as the spec writes them, in both languages | i18n/en.json, i18n/fr.json | A script compared the 14 values with the spec's table: all equal, non-breaking spaces read as spaces; the longest is 80 characters | PASS |
| A08 | Behaviour 3 | The listed keys are deleted | i18n/en.json, i18n/fr.json | The three `mondrian.subtitle-*` keys, `mondrian.credit` and `twelve-labours.filmstrip.hint` read `undefined` in both files; no code reads them | PASS |
| A09 | Behaviour 4 | Title, edition and tabs stay on top, smaller | components/organisms/LaboursMasthead.tsx, 12-travaux/App.tsx | `text-[28px] … labours-stack:text-[56px]` where it was `text-[96px] … labours-display:text-[148px]`; the masthead sits outside the `tabpanel` | PASS |
| A10 | Behaviour 4 | *The month* opens first, with the twelve months and the challenges as one list | 12-travaux/App.tsx, components/organisms/MonthFilmstrip.tsx, components/organisms/FeaturedMonth.tsx | `useState<LaboursSection>('month')`; `grid grid-cols-4 gap-1 labours-stack:grid-cols-12` replaces `overflow-x-auto`; `<ol className="… min-h-0 … overflow-y-auto` | PASS |
| A11 | Behaviour 4 | *The year* shows the project line, the score and the rest | components/organisms/LaboursHero.tsx:34, 47, 54-68, 77, 81 | `{formatScore(score.completed)}`, three `<MiniStat`, `{t('twelve-labours.project.description')}`, `{t('twelve-labours.footer.credit')}` | PASS |
| A12 | Behaviour 4 | Every challenge, photo, note and figure stays reachable | components/organisms/FeaturedMonth.tsx, components/organisms/ChallengeRow.tsx, components/organisms/ProofSection.tsx | `month.challenges.map(`, `noteKeys.map(`, `listProofSections(challenge).map(`; proofs wrap (`flex-wrap`) where they slid sideways | PASS |
| A13 | Behaviour 4 | A change of month or edition keeps the tab | 12-travaux/App.tsx | `setYear(nextYear); setSelectedMonthNumber(selectDefaultMonthNumber(nextYear, TODAY));`, and only `LaboursTabs` calls `setSection` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 23 changed `.ts`/`.tsx` files | exit 0, no output | PASS |
| B02 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP` on the same files | Every hit is prose in a test title or a comment | PASS |
| B03 | Standards checklist, 08: "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `atelier-desk:sticky … atelier-desk:h-[100dvh]` at components/organisms/StudioRail.tsx:28. On a tablet at least 961 px wide in Safari, the panel is in the flow and changes height as the toolbar collapses. Introduced: pre-existing, on a line this branch rewrote; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist, 05: "a route composes organisms and owns no layout primitive" | read in full | `<div className="flex h-svh w-full flex-col gap-3 …` and `className="flex min-h-0 flex-1 flex-col gap-3 labours-stack:gap-5"` in 12-travaux/App.tsx, the page's own entry component. Introduced: the outer `div` is pre-existing, the `tabpanel` `div` is this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | Every other `reviewer` bullet | The changed source files read in full | No other finding. No `VOCABULARY.md` or `INVARIANTS.md` of this app changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose --maxWorkers=2` | 0: 7 files, 137 tests, coverage 100 %. Includes `12-travaux/App.test.tsx`, `StudioRail.test.tsx`, `i18n-parity.core.test.ts`, `labours.core.test.ts`, `labours-appearance.core.test.ts` | PASS |
| C02 | @borso-app/borso-fr | `scripts/mutate-changed.sh 95a0b8cc788213457d6e43ba4cf61ee678ee83bc apps/borso-fr` | 0: 201 mutants killed, 0 survived | PASS |
| C03 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr run typecheck` | 0 | PASS |
| C04 | @borso-app/borso-fr | Every `*.utils.ts` has a sibling `*.utils.test.ts` | `find` lists none without one | PASS |
| C05 | @borso-app/borso-fr | e2e | not run: the app has no `api/` or `domain/` | PASS |

## D. Test coverage of spec

Rows D03, D16 and D17 were checked by red probes: the named element was removed and the page and component tests were run again. Every probe was restored.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Studio: three tabs, each showing its own controls | `it('shows the controls of one tab at a time, so the panel never scrolls')` at components/organisms/StudioRail.test.tsx:79; `expect(screen.queryByLabelText('Complexité')).toBeNull()` at :85 | PASS |
| D02 | Studio: *Compose* and *Download* stay in reach from every tab | `it.each(['Composition', 'Palette', 'Animation'])` at StudioRail.test.tsx:97; `getByRole('button', { name: 'Télécharger' })` at :103 | PASS |
| D03 | Studio: the panel shows its title | (none found.) Failing case: remove `<i>{t('mondrian.title')}</i>` from StudioRail.tsx and all 32 page and component tests pass | FAIL (non-blocking) |
| D04 | Studio: opens on *Composition* | `it('names every slider so it can be reached by label')` at StudioRail.test.tsx:72 opens no tab; `getByLabelText('Complexité')` at :74. Red probe: opening on `palette` fails 2 tests | PASS |
| D05 | Studio: the five custom colours are in *Palette* | `it('offers the five colours of the free palette')` at StudioRail.test.tsx:91; `toHaveLength(5)` at :94 | PASS |
| D06 | Studio: those five colours fit | routed to /visual-validation | routed to /visual-validation |
| D07 | Studio: nothing scrolls at either size | routed to /visual-validation | routed to /visual-validation |
| D08 | Studio: every control keeps its name | StudioRail.test.tsx:55, :62, :69, :74-76, :94 and :102-103 find the controls by name; **structural:** the diff changes no `mondrian.field`, `mondrian.palette`, `mondrian.animation` or `mondrian.action` value | PASS |
| D09 | Studio: every control is at least 44 px high | routed to /visual-validation | routed to /visual-validation |
| D10 | Date request: *Close* is 44 px high | routed to /visual-validation | routed to /visual-validation |
| D11 | The seven texts read as written, in both languages | **structural:** the catalogue value is the text, compared with the spec in A07. `it.each(…)('stay within two lines of a phone in %s')` in i18n/i18n-parity.core.test.ts holds the length with `expect(long).toEqual([])` | PASS |
| D12 | The listed keys are deleted | **structural:** absent from both catalogues (A08), and a read of a missing `TranslationKey` fails the typecheck, which passes (C03) | PASS |
| D13 | Labours: title, edition and tabs stay on top from both tabs | `it('reads in French…')` at 12-travaux/App.test.tsx:13, `toBe('Les douze travaux.')` at :15; the edition is changed from *The year* at :42. **structural:** `LaboursMasthead` renders outside the `tabpanel` in 12-travaux/App.tsx | PASS |
| D14 | Labours: the header is smaller than today | routed to /visual-validation | routed to /visual-validation |
| D15 | Labours: *The month* opens first, with twelve months and the challenges as one list | `it('opens on the month, with its twelve months and its challenges as one list')` at App.test.tsx:22; `ariaSelected).toBe('true')` at :24, `toHaveLength(11)` unpressed months, and the `ol > li` titles at :30 | PASS |
| D16 | Labours: *The year* shows the project line, the score and what else the page says of the year | `it('keeps the score of the year on its own tab when the edition changes')` at App.test.tsx:37 and :18-19 assert only the labels *Bilan en cours* and *Le projet*, the year and the credit. Failing cases, each run alone with all 32 tests still green: the score figure removed (LaboursHero.tsx:47), the three figures removed (:53-69), the edition title removed (:34), the project sentence removed (:77) | FAIL (non-blocking) |
| D17 | Labours: every challenge, photo, note and figure stays reachable | Challenges at App.test.tsx:30, the chosen cover at :51. Notes and proofs have no render test. Failing cases, each run alone with all 32 tests still green: the note text removed from ChallengeRow.tsx, and `listProofSections(challenge)` emptied there, which drops every photo, link and figure | FAIL (non-blocking) |
| D18 | Labours: every edition stays reachable | `it('offers one button per edition')` at App.test.tsx:54; `name: '2025'` at :56 and `name: '2026'` at :57 | PASS |
| D19 | Labours: a change of edition keeps the tab | App.test.tsx:37; `getByText('Bilan en cours')` at :44. Red probe: resetting the tab on a change of edition fails 1 test | PASS |
| D20 | Labours: a change of month keeps the tab | `it('brings the month a reader picks into focus')` at App.test.tsx:60; `getByRole('heading', { level: 2, name: 'Mars.' })` at :65 | PASS |
| D21 | Labours: the twelve months are visible without sliding | routed to /visual-validation | routed to /visual-validation |
| D22 | Labours: the list of challenges is the only thing that scrolls | routed to /visual-validation | routed to /visual-validation |
| D23 | Labours: nothing scrolls in *The year* | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None: a static site with no server | Any write or shared state? | `grep -nE 'insert\(\|update\(\|delete\(\|onConflict\|transaction\(\|fetch\(\|localStorage'` and `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed files print nothing. The added state is two `useState` in one browser tab: `useState<StudioSection>('composition')` at StudioRail.tsx:94 and `useState<LaboursSection>('month')` in 12-travaux/App.tsx | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — the studio panel is sized with `100dvh` while it is in the page's flow on a desktop width; pre-existing.
- B04 — the twelve labours' page component owns layout `div`s, one of them new.
- D03 — no test asserts the title of the studio panel.
- D16 — no test asserts the score, the three figures, the edition title or the project sentence of *The year*.
- D17 — no test asserts that a note, a photo, a link or a figure of a challenge is rendered.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec is incomplete on four changes the diff makes. `ChipLink` gains a taller invisible tap target. The month cards no longer list challenge titles, which stay one tap away. A month with no cover of its own no longer shows a borrowed photo on a phone, where that photo stays in its challenge. Proof photos wrap at 140 px high on a phone where they slid sideways at 220 px.
- Could the taller tap target of `ChipLink` steal a tap from the link above it? Its 11 px overhang is larger than the 6 px gap between two wrapped rows. September 2025 is the only challenge with several links. Measured there in headless Chromium at 375 and 1280 px, each link answers over its whole visible area, because the wrapped link does not sit under another link. A future challenge with two stacked links would overlap by 5 px.
- `innerRuleColor` in `labours/labours-appearance.core.ts` has no reader left since `FilmstripCard` dropped its inner rule. Should it go with it?

## Verdict: PASS
