# Technical validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 701e02038f70faed14ac8db416128dc507685c61
- Run at: 2026-12-23T04:45:00+00:00
- Round: 1 of a new review
- Reviewed: 87036bd76698db0b8043ac468d864c34342f53fd
- Touched workspaces: @borso-app/skull-king, `site/` and `domain/` only

Follows [`technical-validation-2026-12-23-0124.md`](technical-validation-2026-12-23-0124.md). This report reads `git diff 701e02038..HEAD -- apps/skull-king/site apps/skull-king/domain`: 13 files, all under `site/`. The wide events under `api/` have their own report. Since the earlier report, the spec gained behaviours 9 and 10, the two shorter names of behaviour 3 and the dot of behaviour 6. 4 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/skull-king/site/src/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | « Couleur des cheveux » becomes « Teinte », « Boucle d’oreille » becomes « Boucle » | i18n/fr.json:138, :144 | `"hairColor": "Teinte"`, `"earring": "Boucle"`; in English `"hairColor": "Shade"` | PASS |
| A02 | Behaviour 3 | « Couleurs » still holds the skin tones | components/organisms/PirateSheet.tsx | `<SwatchPicker label={t('pirate.parts.skin')} swatches={SKIN_TONES.map(…` and `avatar: { ...draft.avatar, skin }` | PASS |
| A03 | Behaviour 6 | « Manches » carries the dot of a round that does not add up, named for a screen reader | components/organisms/ScoresScreen.tsx | Present since the earlier report, unchanged here. Now in the spec, see D03 | PASS |
| A04 | Behaviour 9 | The focus lands on the player just named, and the list scrolls to them | components/organisms/HomeScreen.tsx:66 | ``focusWhenPainted(`[aria-label="${CSS.escape(t('home.editPlayer', { name: typed.name }))}"]`)``, which calls `focus()` | PASS |
| A05 | Behaviour 10 | The bids, the results, « Scores » and the invitation keep 16 px, or the status bar when larger | BiddingScreen.tsx:37, ScoringScreen.tsx:64, ScoresScreen.tsx:61, InviteScreen.tsx:34 | `pt-[max(1rem,env(safe-area-inset-top))]` on the four; `viewport-fit=cover` in apps/skull-king/site/index.html:7 | PASS |
| A06 | Behaviours, last paragraph | `common.scores`, `common.done`, `account.openGame` and `scores.cell` do not change | i18n/fr.json, i18n/en.json | The diff changes only `pirate.parts.hairColor` and `pirate.parts.earring` | PASS |

## Earlier FAIL rows

| # | Earlier row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B04 | `7dd6892b0`: `SkinTonePicker.tsx` is deleted. `components/atoms/SwatchPicker.tsx` imports nothing and takes `value`, `name` and `fill`; PirateSheet.tsx reads the domain | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP` on `site/src` | One hit, `import * as Sentry`, which is no assertion | PASS |
| B03 | Types | `pnpm --filter @borso-app/skull-king run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, 08: "a size in the page's flow is built on `svh`, never `dvh`" | The changed files read against it | `mx-auto flex min-h-dvh w-full max-w-lg` at components/organisms/InviteScreen.tsx:34. In a Safari tab the invitation changes height as the toolbar collapses, and its bottom button moves with it. Introduced: pre-existing, on a line this branch rewrote; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | The changes to each source file read against the bullets. `SwatchPicker` compared with `atom-plain` | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king exec vitest run --project core --changed 701e02038f70faed14ac8db416128dc507685c61 --coverage --reporter=verbose --maxWorkers=2` | 0 | PASS, 13 files and 116 tests, coverage 100 %, with `HomeScreen`, `PirateSheet`, `BiddingScreen`, `ScoringScreen` and `ScoresScreen` tests |
| C02 | @borso-app/skull-king | e2e | - | not run: no domain/ file changed, and the api/ changes belong to the report on the wide events |
| C03 | @borso-app/skull-king | `scripts/mutate-changed.sh 701e02038f70faed14ac8db416128dc507685c61 apps/skull-king/site` | 0 | PASS, no gated file of the site changed, so nothing ran |
| C04 | @borso-app/skull-king | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3. The two names are shorter | **structural:** they are constants of the catalogue, i18n/fr.json:138 and :144 | PASS |
| D02 | 3. Each name takes one line at 375 px | routed to /visual-validation | routed |
| D03 | 6. « Manches » carries the dot when a closed round does not add up, and none otherwise | "marks the rounds tab when a round played before does not add up" and "leaves the rounds tab unmarked…" at components/organisms/ScoresScreen.test.tsx:55, :74; line 65 `'une manche ne tombe pas juste'` | PASS |
| D04 | 3. « Couleurs » holds the skin tones | components/organisms/PirateSheet.test.tsx:29; the groups equal `['Couleur', 'Teint']` | PASS |
| D05 | 3. A tapped skin tone changes the pirate | (none found.) Failing case: with `skin` left out of the `onSelect` this branch rewrote in PirateSheet.tsx, tapping a tone changes nothing, and all 351 tests of `site/src` pass. The code is right today | FAIL (non-blocking) |
| D06 | 9. The focus lands on the player just named | "focuses the player just named, so the list scrolls to them" at components/organisms/HomeScreen.test.tsx:69; `expect(document.activeElement).toBe(getNamed('button', 'Modifier Nouvelle'))`. Red probe: without the call, it fails | PASS |
| D07 | 9. The list scrolls to them, with sixteen known players | routed to /visual-validation | routed |
| D08 | 10. 16 px, or the status bar when larger | routed to /visual-validation | routed |
| D09 | 2. The focus ring of a game card is whole in its sheet | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in scope | Does the diff write to a database or keep state? | The 13 files are `site/src` components, catalogues and one test. No module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — the invitation is sized on `dvh` in the page's flow; pre-existing.
- D05 — no test taps a skin tone.

## Notes

- `focusWhenPainted` looks for the new player once, on the next frame. The form calls it from an asynchronous submit, where React may draw the player in a later task. Can a slow phone paint a frame first, and leave the focus nowhere? No run showed it.

## Verdict: PASS
