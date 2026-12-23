# Technical validation — Every Archipel screen fits, with no unnecessary text (behaviour 14, brass-rimmed buttons and readable text)

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none. Decision: `docs/adr/2026-12-23T1815-archipel-brass-rimmed-buttons-and-readable-text.md`
- Branch: claude/serene-ptolemy-trx06m
- Base: 8ac4cb5131d164f6250cd66899080c4bbe2d2ca8
- Run at: 2026-12-23T18:58:00Z
- Round: 1
- Reviewed: 2b2a4c7f340eddcc538de6e36377bfb16f05190e
- Touched workspaces: @borso-app/archipel, @borso/shared (Last Loop Lépin consumes the shared adapter)

Only behaviour 14 changed, so behaviours 1 to 13 are not walked again. Paths under *Code* are relative to `apps/archipel/site/src/` unless they start with `packages/` or `apps/`.

4 use cases routed to /visual-validation; out of scope for this report: no screen gains a scroll or a cut title in French and in English, the drawn ring and check of a chosen colour, the drawn alignment of the Google and passkey buttons, and the look of the rims.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | No plan, by design | - | files taken from the diff | PASS |
| A01 | B14 | Icon in a round ivory button, label in an ivory pill, brass rim | components/atoms/table-button.variants.ts, raised-button.variants.ts | `paper: 'brass-button face-paper text-row font-semibold'`, `square: 'h-11 w-11 shrink-0 rounded-full'`, `bar: 'h-13 w-full min-w-0 rounded-full px-4'` | PASS |
| A02 | B14 | Main action green, destructive red | components/atoms/raised-button.variants.ts | `go: 'brass-button face-go …'`, `stop: 'brass-button face-stop …'` | PASS |
| A03 | B14 | A chosen option is filled with brass | components/atoms/raised-button.variants.ts, segment.variants.ts | `chosen: 'brass-button face-brass …'`, `` picked: `${SEGMENT_CLASS} brass-fill` `` | PASS |
| A04 | B14 | Fields, panels and tiles are rounded, no button keeps a square corner | styles/tokens.css | `--radius-field: 26px; --radius-panel: 18px; --radius-tile: 14px;` and `border-radius: var(--radius-field)` in `field-well` | PASS |
| A05 | B14 | Titles, codes, points and number tokens in Fraunces, every other text in Figtree | components/molecules/groups/LeaderboardItem.tsx:44-49, components/atoms/history/PointsOverTimeChart.tsx:78, components/organisms/history/GameSummaryScreen.tsx:131, components/atoms/TextField.tsx:31 | Failing case: the total points of a ranking row, the last points of a chart line and « N points » of the winner in a summary lost `font-display` and are drawn in Figtree, and so is the code typed in the join sheet (`isCode`). The spec lists points and codes as Fraunces without exception. The ADR says no column may use the title font, so the two documents disagree on the ranking. Fix: name the exception in the spec, or restore the face | FAIL (non-blocking) |
| A06 | B14 | Figtree's figures share one width | styles/tokens.css | `font-variant-numeric: lining-nums tabular-nums`. Measured in Chromium on the built CSS at 100 px: ten digits at 62.3 px in weight 400 and 62.9 px in weight 600 | PASS |
| A07 | B14 | A label reads at 4.5 to 1 or more on its button, enabled or disabled | components/molecules/BuildTile.tsx:39, components/molecules/OfferAnswerButton.tsx:40 | `disabled:opacity-45` and `disabled:opacity-50`. Failing cases, computed from the tokens over the oak table `#a5703e`: a build tile the player cannot afford writes its count of pieces left at 3.3 to 3.5 to 1, and a disabled offer answer (a player who refused or has not answered) writes the name at 2.3 (orange) to 4.0 (white) to 1. The shared button uses a flat `--color-off` face for this reason (5.2 to 1), these two buttons were left on fading. Fading is pre-existing, the claim is this branch's | FAIL (blocking) |
| A08 | B14 | The rim of a chosen option reads at 3 to 1 or more | styles/tokens.css | `--color-brass-rim: #8a6210`, used by `brass-fill` and `face-brass`, asserted by D06 | PASS |
| A09 | B14 | A chosen colour shows a ring and a check | styles/tokens.css, components/atoms/ColourBead.tsx | `:is(label:has(:checked), [aria-checked='true']) > &`. Rendered on the built CSS: chosen bead 36 px with a 6 px ring in `#7a4e00` and a visible check, unchosen 42 px with a hidden check, in both the radio button and the label form | PASS |
| A10 | B14 | Google's white pill in the language of the app | components/organisms/account/GoogleButton.tsx:25-29 | `scriptLanguage: i18n.language, shape: 'pill', logoAlignment: 'center'` | PASS |
| A11 | B14 | « Clé d’accès » at the same height, width and centre | components/atoms/table-button.variants.ts, account/GoogleButton.tsx:50 | `quick: 'relative mx-auto h-10 w-full max-w-100 rounded-full …'`, 400 px being the adapter's `WIDEST_BUTTON_PIXELS` | PASS |
| A12 | B14 | A language change changes the button the next time « Compte » opens | packages/shared/account-handling/browser/google-identity.adapter.ts | `if (initialized?.scriptUrl === scriptUrl) return initialized.identity;` and `canReuseLoadedScript(scriptUrl, loadedScript.url)` | PASS |
| A13 | B14 | `CREDITS.md` names the two fonts, « Réglages » does not | apps/archipel/CREDITS.md:18-26 | `Title font [Fraunces]… copyright 2020`, `Text font [Figtree]… copyright 2022`, both matching the `LICENSE` of each package. `SettingsScreen.tsx` holds only game-icons.net and Lucide | PASS |
| A14 | ADR | Two font packages replace one, 18,096 and 34,360 bytes of latin files | apps/archipel/package.json | `"@fontsource/figtree": "5.3.1", "@fontsource/fraunces": "5.3.2"`. Read on disk: 18096, and 11384 + 11432 + 11544 = 34360 | PASS |
| A15 | Goal | Last Loop Lépin does not change | packages/shared/account-handling/browser/google-identity.adapter.ts | `theme: 'outline'`, `shape: mount.shape ?? 'rectangular'`, `logo_alignment: mount.logoAlignment ?? 'left'`. Its call passes `{ clientId, locale, onCredential }`, so the URL stays plain and every option keeps its former value | PASS |
| A16 | B14, fields | A focused field is visible | components/atoms/TextField.tsx:31 | `outline-none focus:outline-sea focus:outline-2`. Tailwind 4 builds `.outline-none{--tw-outline-style:none;…}` and `.focus\:outline-2:focus{outline-style:var(--tw-outline-style);…}`. Failing case: focus the join code, the host's nickname or the guest's nickname, and the computed `outline-style` is `none` with an unchanged border (measured in Chromium on the built CSS). The base drew `focus:border-gold`, which this branch removed, so the field has no focus mark but the caret. Fix size: one line, drop `outline-none` or use `outline-hidden` with `focus:outline-solid` | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | Format clean | `pnpm exec oxfmt --check <changed-files>` | exit 0 | PASS |
| B03 | Type assertions limited, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)'` on the changed files | matches only in test titles and in one sentence of `outside-game-surfaces.test.ts` | PASS |
| B04 | Typecheck | `pnpm --filter <pkg> run typecheck` for archipel, last-loop-lepin and shared | exit 0 three times | PASS |
| B05 | Standards checklist, a mark that says a state still draws | read in full | `isChosen ? 'brass-fill border-transparent'` with `isPlanning && 'border-2 border-dashed'` at components/molecules/BuildTile.tsx:40-43. Failing case: during another player's turn, tap a build tile to prepare it. Its dashed planning edge becomes transparent (computed `rgba(0,0,0,0)`), where the base drew it dashed in gold. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist, the other `reviewer` bullets | each changed source file read against them | no other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose` | 0, 18 tests, `google-identity.adapter.test.ts` and `google-script.core.test.ts` | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed <base> --coverage --reporter=verbose` | 0, 512 tests in 40 files, `brass-rimmed-look.test.ts` and `raised-button.variants.test.ts` among them | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core` (the lockfile moved) | 0, 3159 tests in 300 files | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <base> --reporter=verbose` | 0, 105 tests | PASS |
| C05 | @borso/shared | `scripts/mutate-changed.sh <base> packages/shared` | 0, 76 mutants killed, 0 survived | PASS |
| C06 | @borso-app/archipel | `scripts/mutate-changed.sh <base> apps/archipel` | 0, no gated file changed | PASS |
| C07 | @borso-app/archipel | back-e2e | not run: no api/ or domain/ file changed | PASS |
| C08 | @borso-app/archipel, @borso/shared | each `*.utils.ts` has its `*.utils.test.ts` | `find` lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Icon buttons round, label buttons pills, no square corner | `rounds every size of the shared button that draws a face` and `rounds every button and field a component draws by itself` in components/brass-rimmed-look.test.ts: `expect(square).toStrictEqual([])` | PASS |
| D02 | Brass rim, green main action, red destructive one | `draws the %s button with the brass rim…` in components/atoms/raised-button.variants.test.ts: `expect(classes).toEqual(expect.arrayContaining(['brass-button', face]))` | PASS |
| D03 | A chosen option is filled with brass | `fills the picked option with brass and leaves the idle one bare on the track` in components/shared-surfaces.test.tsx: `expect.arrayContaining(['brass-fill', 'rounded-full', 'h-[46px]'])` | PASS |
| D04 | Fraunces for titles and big numbers, Figtree elsewhere, figures of one width | `writes the titles and the big numbers in Fraunces and everything else in Figtree` in brass-rimmed-look.test.ts: `toStrictEqual(TITLE_AND_BIG_NUMBER_OWNERS.toSorted())` and `tabular-nums`. The list leaves out the cases of A05 | PASS |
| D05 | Label at 4.5 to 1, enabled and disabled, on the shared button | raised-button.variants.test.ts: `measureContrast(readToken('off-ink'), readToken('off'))` and `toBeGreaterThanOrEqual(AA_TEXT_CONTRAST)`. Nothing measures the two buttons of A07, which is counted there | PASS |
| D06 | Rim of a chosen option at 3 to 1 | `keeps the rim that says « chosen » at 3 to 1 or more against %s`: `toBeGreaterThanOrEqual(AA_STATE_CONTRAST)` | PASS |
| D07 | A chosen colour shows a ring and a check | routed to /visual-validation | PASS |
| D08 | Google's white pill, centred logo | `renders Google’s white pill in the language of the app…` in components/organisms/account/AccountScreen.test.tsx: `expect.objectContaining({ theme: 'outline', shape: 'pill', logo_alignment: 'center', locale: 'fr' })` | PASS |
| D09 | The app asks Google for its own language, and again after a change in « Réglages » | (none found). `AccountScreen.test.tsx` asserts `locale` alone, which the ADR says does not set the language at first. Red probe: with `scriptLanguage: i18n.language` deleted from GoogleButton.tsx, the 41 tests of `organisms/account` and `SettingsScreen.test.tsx` still pass. The adapter tests pass the language themselves, so they do not see the missing prop. Failing case: that line is lost, and a French app in an English browser shows an English Google button with CI green. Fix: with no `window.google`, assert that the script appended has `?hl=fr`, then `?hl=en` after a language change and a new mount | FAIL (blocking) |
| D10 | A language change loads the script and initialises again, the same language does not | `loads the script and initialises the client again only when the language changes` in packages/shared/account-handling/browser/google-identity.adapter.test.ts: `expect(googleIdentity.initialize).toHaveBeenCalledTimes(2)` | PASS |
| D11 | « Clé d’accès » at Google's height, width and centre | `puts the artboard icon before « Se connecter »…` in AccountScreen.test.tsx: `arrayContaining(['h-10', 'w-full', 'max-w-100', 'mx-auto', 'rounded-full'])` | PASS |
| D12 | Credits name the fonts, « Réglages » does not | **structural:** static text at apps/archipel/CREDITS.md:18-26, and no font entry in components/organisms/SettingsScreen.tsx | PASS |
| D13 | Last Loop Lépin keeps its script and its button | `keeps the plain address when the app asks for no language` in packages/shared/account-handling/browser/google-script.core.test.ts: `toBe(PLAIN_URL)`. The two defaults at google-identity.adapter.ts are held by the mutation run C05 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any write path? | `git diff --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `api/` | PASS |
| E02 | `loadedScript`, `pendingScriptByUrl`, `initializedClientById` in google-identity.adapter.ts | Per-process state | Browser modules, one copy per page, stating no rule for the application. Two languages in flight are held by `const isStillTheClient = initializedClientById.get(clientId) === client;` and by the test `keeps the language asked last when the script of the one before fails late` | PASS |

## Blocking findings

- A07 — Disabled build tiles (3.3 to 3.5 to 1) and disabled offer answers (2.3 to 4.0 to 1) break the spec's 4.5 to 1.
- A16 — `TextField` draws no focus mark any more: `outline-none` cancels `focus:outline-2` in Tailwind 4, and the gold border was removed.
- D09 — No test fails when `GoogleButton` stops asking Google for the language of the app.

## Non-blocking findings

- A05 — Points in the ranking, the chart and the summary, and the typed join code, are in Figtree where the spec says Fraunces. The ADR forbids it for columns, so the spec needs the exception.
- B05 — The dashed planning edge of a build tile disappears once the tile is chosen.

## Notes

- Spec incomplete: `FinalBoard.tsx` and `ReplayPlayer.tsx` lose the wooden frame around the board. The board draws its own frame, so this reads as removing a double one, but neither the spec nor the ADR says it.
- Spec wording: « every button … inside a brass rim » does not hold for build tiles, opponent panels, offer answers, the Cities tracks and list rows, which are rounded but carry no brass rim unless chosen. Is a tile or a row meant to be exempt? The spec only says they are rounded.
- Question: if the script of the first language loads after that of the second, the abandoned mount still calls `initialize` last. Does Google's library then send the credential of the visible button to the abandoned handler? It needs the real library, which cannot be reached here.
- Contrasts of A07 are computed from the tokens on the flat oak colour, without its grain. A09, A06, A16 and B05 were measured in Chromium on a page holding the components' class strings and the CSS of `vite build`, not on the running app.
- Not checked, as the brief accepts: Google's own final button, a real sign-in and a real phone.

## Verdict: FAIL
