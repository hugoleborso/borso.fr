# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa
- Run at: 2026-12-23T05:20:00+00:00
- Round: 1
- Reviewed: f8ada45b26cb86e93859202026b30f73f1054bb7
- Touched workspaces: @borso-app/last-loop-lepin (site only)

This report reads only `git diff 2111f7c1...f8ada45b -- apps/last-loop-lepin`. The rest passed the [earlier review](./technical-validation-2026-12-23-0405.md), so category A holds the claims this diff touches. 5 browser claims routed to /visual-validation; out of scope for this report: the fit of the keypad, of the finish prompt, of the admin grid, of the names on two lines, and the credit drawn over the map.

`O/` is `apps/last-loop-lepin/site/src/components/organisms/`, `S/` is `apps/last-loop-lepin/site/src/`, and `T` is `S/screens-fit.test.tsx`. "Probe" means the code was changed to break the claim, the named tests were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4 | "Shotgun" holds the seats, the prices, the time and the button | O/ShotgunCard.tsx:87 | `clsx(TITLE_ROW_CLASS, TITLE_ROW_CLASS_BY_PLACE[place])`. On a phone only the title goes to `max-lg:sr-only`, under a tab of the same name | PASS |
| A02 | 5, 6 | The feed scrolls alone, and its filter shows only with a choice | O/LiveFeed.tsx:60 | `const filters = listLiveFeedFilters(followedSlugs !== null);` then `<Show when={filters.length > 1}>`. S/routes/SpectatorPage.tsx:257 always passes a set, so a chosen filter never loses its control | PASS |
| A03 | 15 | The secondary links of "Inscription" sit side by side | O/RegistrationSummary.tsx:170 | `<ActionLink key="whatsapp" href={whatsappUrl} variant="compact" isExternal>`, in the row of the two others. Rendered in Chromium at 375 px with the site's font, each of the three links is 93 px wide and holds its text | PASS |
| A04 | 16 | "Virement" and "Règlement" split the screen while the waiver is unsigned | S/routes/PaymentPage.tsx:78 | `const place = view === 'transfer-and-waiver' ? 'tab' : 'page';`. Each title is drawn by the tab or by the panel | PASS |
| A05 | 19 | Seven tabs and "Verrouiller" in four columns, each at least 44 px high | O/navigation-styles.ts:3 | `grid shrink-0 grid-cols-[repeat(4,auto)] gap-1.5 lg:flex`, items keep `min-h-11` | PASS |
| A06 | 20 | The keys never go under 44 px | O/BibKeypad.tsx:107 | `grid min-h-[188px] max-h-80 flex-1 grid-cols-3 grid-rows-4 gap-1`. Four rows of 44 and three gaps of 4 make 188 | PASS |
| A07 | 20 | "Pointer" and "Annuler" stay visible | O/BibKeypad.tsx:132, O/PunchPanel.tsx | `{lastMark}` in the row of "Pointer" on the keypad, `<Show when={mode === 'grid'}>{lastMarkBar}</Show>` in the grid | PASS |
| A08 | 20 | The prompt that ends the race shows when every runner is out | S/routes/AdminPage.tsx:84-88 | `const rankedWithRelays = [...ranked, ...relayRanked];` then `countStandingRunners(rankedWithRelays)`. The base counted solo runners alone and offered to end a race a relay still ran | PASS |
| A09 | 20, 22 | An empty list still says so when no prompt does | O/PunchPanel.tsx:274, O/DidNotFinishPanel.tsx:198 | `tiles.length === 0 && !isFinishPrompted`, `view === 'in-race' && isFinishPrompted` | PASS |
| A10 | 24, 26, 28 | A switch names its panel, which does not repeat the title | O/PasswordResetCard.tsx:16, O/CreateEditionForm.tsx:69, O/EditionEditForm.tsx:101 | `<Show when={place === 'page'}>`, `<Show when={currentEdition === null}>`, `<Card label={t('admin.setup.edit-title')}>` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` file of the app | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | none | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | Each changed source file, the three new ones included (`MapCreditButton`, `UndoBar`, `CreditedMapFrame`), read in full against the bullets that apply to a site | No finding. `UndoBar` keeps its shapes in a lookup record, and `CreditedMapFrame` holds one view state, as its blueprint allows | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 2111f7c1349eb784c3d4e7d249734a3be4d8d4aa --coverage --reporter=verbose --maxWorkers=2` | 0. 13 files, 149 tests. Ran: screens-fit (51 tests), CourseMap, PunchPanel, CorrectionPanel, ArchivedEditionCard, App, i18n-parity.core | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e` | not run: no `api/` or `domain/` file changed | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed | PASS |
| C04 | @borso-app/last-loop-lepin | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4. The title of the shotgun is drawn on its page, and only for a screen reader under its tab | T:415; `expect(title.className).toContain('max-lg:sr-only')`, `expect(pageTitle.className).not.toContain('sr-only')` | PASS |
| D02 | 5. A name wraps on two lines, in the list and in the follow sheet | T:448; `expect(name.className).toContain('line-clamp-2')`, `expect(cut).toEqual([])` | PASS |
| D03 | 6. No filter with one choice | T:481; `queryByRole('group', { name: french.live.feed.filter })).toBeNull()`. Probe: 1 of 51 red | PASS |
| D04 | 10. The ticked waiver is recorded with the seat | T:540; the requests sent end with `'POST /api/me/waiver'` | PASS |
| D05 | 14. The same when joining a team | T:638; the requests sent end with `'POST /api/me/waiver'` | PASS |
| D06 | 15. The WhatsApp group sits in the row of the links | T:684; `toEqual(['Mon équipe', 'Ma fiche coureur', 'Groupe WhatsApp'])` | PASS |
| D07 | 16. Each title of the payment is said once | T:716; `within(transferPanel).queryByText('Virement')).toBeNull()`, `within(waiverPanel).queryByRole('heading')).toBeNull()`. Probes: each title always drawn, 1 of 51 red each | PASS |
| D08 | 19. The tabs and the lock in one grid | T:755; `toContain('grid-cols-[repeat(4,auto)]')` | PASS |
| D09 | 20. The keys keep four whole rows, and the undo sits beside "Pointer" | T:811; `toContain('min-h-[188px]')`, `expect(undo.parentElement?.parentElement).toBe(punch.parentElement)`. Probe: `min-h-0` put back, 1 of 51 red | PASS |
| D10 | 20. The empty race is said once | T:785; `queryByText('Personne en course.')).toBeNull()`, then found with nobody ranked. Probes: each of the two conditions removed, 1 of 51 red in this file each | PASS |
| D11 | 20. No prompt while a relay still runs | T:800; `queryByText('Plus personne en course.')).toBeNull()`, then `getByText('2 DNF')`. Probe: solo runners counted alone, 1 of 51 red | PASS |
| D12 | 24, 26. A panel under a tab has its name and does not draw it twice | T:965; `expect(titles()).toEqual([])` after each tab, with the region found by name | PASS |
| D13 | Not in the spec. The credit of the map opens on a tap | O/CourseMap.test.tsx:45; `expect(frame?.getAttribute('data-credit')).toBe('folded')`, then `'shown'`. Probe: shown at first, 1 of 1 red | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep shared state? | `git diff --stat` on `apps/last-loop-lepin/api` and `apps/last-loop-lepin/domain` prints nothing. The one state added is `useState` in O/CreditedMapFrame.tsx:11 | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec is incomplete. It names neither the names on two lines, nor the credit of the map folded behind a button, nor the prompt that now waits for the relay teams. The commit message of `2b130f1d5` names the last one.
- Do the terms of the IGN basemap allow its credit to be hidden until a tap? The base always drew it. The terms were not read for this report.
- The keypad still cuts the name of the typed bib (`max-w-full truncate`, O/BibKeypad.tsx:83). Was it left out on purpose? The spec does not ask for it.

## Verdict: PASS
