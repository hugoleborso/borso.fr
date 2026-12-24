# Technical validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 534920d864a6283ca5fa120bb0301c15bc6ebe20
- Run at: 2026-12-23T17:18:23+00:00
- Round: 1
- Reviewed: 53a67ccb40a3b21db16feb815c12510bc4ffdd82
- Touched workspaces: @borso-app/skull-king, @borso-app/pragma, `site/` only in both

The diff holds two changes. One is the ship's window of Skull King's home (behaviour 1 of the spec and two product choices). The other is the line that counts the setlists of a song in pragma, which this spec does not name. It is checked against behaviour 48 of [`docs/features/pragma/screens-fit/spec/spec.md`](../../../pragma/screens-fit/spec/spec.md), edited in the same diff. Behaviours 2 to 10 of the Skull King spec are untouched by this diff and were not walked again.

6 use cases routed to /visual-validation; out of scope for this report. Paths under A, B and D are relative to `apps/skull-king/site/src/` or `apps/pragma/site/src/`, as the row says.

Rows marked "measured" come from a local Vite server without its API, signed out, with names of 16 characters, in headless Chromium at 375 x 667 and 1280 x 720, with 0, 3, 8 and 16 known players.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Skull King 1 | « Jouer », the code field and its buttons stay at the bottom, the title at the top | components/organisms/HomeScreen.tsx:94-99 | `flex h-svh w-full max-w-lg flex-col`, then `flex min-h-35 flex-1 flex-col px-1.5` around the window. Measured: the page is 667 of 667 and 720 of 720 with every count, and « Jouer » stays at y 511 and y 564 | PASS |
| A02 | Skull King 1 | The players are the one list, and scroll alone when they are more than fit | components/organisms/HomeScreen.tsx:101 | `<ScrollList className="grid grid-cols-4 content-start …">`. Measured with sixteen: the list is 522 of 337 on the phone, 522 of 390 on the desktop, and the page does not overflow | PASS |
| A03 | Skull King 1 | A rounded brass rim with bolts, dark inside, lit from the top left | components/atoms/ShipWindow.tsx:10-11, styles/tokens.css:102, :160 | `ship-window … rounded-window p-3.25`; `url('/textures/brass.webp')`, `var(--bolt)`, `linear-gradient(150deg, rgb(255 244 210 / 0.4) 0%, …`; `--color-ground: var(--color-surface-2)` inside. The texture file exists | PASS |
| A04 | Skull King 1 | A row cut at the top or at the bottom goes into the shadow of the rim | components/atoms/ShipWindow.tsx:13, styles/tokens.css:174 | `inset 0 11px 10px -5px rgb(0 0 0 / 0.85)` and `inset 0 -11px 10px -5px rgb(0 0 0 / 0.75)` on a glass drawn after the list | PASS |
| A05 | Skull King 1 | The window is there with one player or sixteen | components/organisms/HomeScreen.tsx:100 | `<ShipWindow>` stands under no condition | PASS |
| A06 | Skull King 1 | It is as tall as its players, up to the room left | components/organisms/HomeScreen.tsx:99, components/atoms/ShipWindow.tsx:10 | `flex min-h-0 flex-col` with no `flex-1` on the window, in a `flex-1` slot. Measured at 375: 140 px for « + » alone, 140 with three known players, 344 with eight, 363 of 363 with sixteen | PASS |
| A07 | Skull King 1 | « + » is inside the window | components/organisms/HomeScreen.tsx:136-149 | `{canAdd ? (<li className="flex min-h-22.5 flex-col items-center"><Button variant="dashed"` inside `ScrollList` | PASS |
| A08 | Skull King 1 | The four portraits of a row keep their 64 px at 375 px | components/organisms/HomeScreen.tsx:101 | `grid-cols-4 … gap-x-1 … px-1`. Measured: four portraits of 64 x 64 at x 31, 114, 197 and 280, and the list does not overflow sideways (337 of 337) | PASS |
| A09 | Skull King 1 | The name field sits under the list and does not move the buttons | components/organisms/HomeScreen.tsx:154 | `{isNaming ? (<form className="m-0 flex gap-2 px-4"` after the slot. Measured with sixteen: the window goes from 363 to 295 px, and « Jouer » stays at y 511 | PASS |
| A10 | Skull King, *Product choices* | Only home has the window | components/organisms/HomeScreen.tsx:32 | `grep -rn ShipWindow site/src` finds one import, in `HomeScreen.tsx` | PASS |
| A11 | Pragma 48 | The names stay in one sentence while they hold in 60 characters, commas included, a lone setlist included | routes/catalog/song-page.core.ts:42-45 | `names.length > LONGEST_NAMES_WRITTEN_ON_THE_PAGE ? { kind: 'counted', setlists: holding }`, with the constant at 60 | PASS |
| A12 | Pragma 48 | Beyond, it says how many, such as "Dans 5 setlists" or "Dans 1 setlist" | components/molecules/SongSetlistsLine.tsx:34, i18n/fr.json:247-248 | `t('catalog.inManySetlists', { count: line.setlists.length })`; `"inManySetlists_one": "Dans {{count}} setlist"`, `"inManySetlists_other": "Dans {{count}} setlists"`. No caller still passes `total` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the seven changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the same files | no hit | PASS |
| B03 | Types | `pnpm --filter <pkg> run typecheck` for both apps | exit 0 for both | PASS |
| B04 | Standards checklist, every `reviewer` bullet | The changed source files read in full against each bullet, `ShipWindow` compared with `atom-plain` | No finding. The page is sized on `h-svh`, the window adds no text, and no `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king run test:core --changed 534920d864a6283ca5fa120bb0301c15bc6ebe20 --coverage --reporter=verbose` | 0 | PASS, 1 file and 9 tests, `HomeScreen.test.tsx`. The coverage table is empty (0/0), because no gated file changed |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 534920d864a6283ca5fa120bb0301c15bc6ebe20 --coverage --reporter=verbose` | 0 | PASS, 100 files and 714 tests, with `song-page.core.test.ts`, `SongSetlistsLine.test.tsx` and `i18n-parity.core.test.ts`. Coverage of `song-page.core.ts` is 100 % |
| C03 | both | e2e | - | not run: no api/ or domain/ file changed |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh 534920d864a6283ca5fa120bb0301c15bc6ebe20 apps/pragma` | not captured | PASS, `song-page.core.ts` at 100.00, 24 mutants killed and none survived; it printed "every mutation run passed" |
| C05 | @borso-app/skull-king | `scripts/mutate-changed.sh 534920d864a6283ca5fa120bb0301c15bc6ebe20 apps/skull-king` | not captured | PASS, it printed "no gated file or mutation setup changed", so nothing ran |
| C06 | both | Each `*.utils.ts` has a sibling test (`find`) | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Skull King 1. « Jouer », the name field and the code field are outside the list that scrolls | "scrolls the players alone, and keeps the name field, Jouer and the code out of them" at skull-king components/organisms/HomeScreen.test.tsx:19; line 28 `expect(players?.className).toContain('overflow-y-auto')`, line 30 `players?.contains(control)` equals three `false` | PASS |
| D02 | Skull King 1. The title and « Jouer » are outside the window | "frames %i known players and the add button in the window, and nothing else" at HomeScreen.test.tsx:38; lines 49 and 50, `ship?.contains(…)` is `false` for « Jouer » and the `h1` | PASS |
| D03 | Skull King 1. The players sit behind the window, with few or many | Same test, run with 0, 3 and 8 known players; line 46 `expect(ship?.querySelectorAll('ul > li')).toHaveLength(count + 1)`. Red probe: with `ShipWindow` replaced by a `div`, all three fail. Sixteen is **structural:** no condition stands before `<ShipWindow>` at HomeScreen.tsx:100 | PASS |
| D04 | Skull King 1. « + » is inside the window | Same test; line 47 `expect(ship?.contains(getNamed('button', 'Ajouter un joueur'))).toBe(true)` | PASS |
| D05 | Skull King 1. The name field sits under the list | HomeScreen.test.tsx:35 `isBefore(nameField, play)` is `true`, and line 48 finds no `input` in the window | PASS |
| D06 | Skull King 1. A cut row goes behind the rim, and the glass does not take the taps | "clips the players at the opening of the window, under a glass that lets taps through" at HomeScreen.test.tsx:54; line 60 `toContain('overflow-hidden')`, line 62 `toContain('pointer-events-none')`. Red probe: without `pointer-events-none`, it fails | PASS |
| D07 | Skull King 1. The buttons do not move, at both sizes | routed to /visual-validation | routed |
| D08 | Skull King 1. The brass, the bolts, the dark inside and the light from the top left | routed to /visual-validation | routed |
| D09 | Skull King 1. A cut row goes into the shadow at the top and at the bottom | routed to /visual-validation | routed |
| D10 | Skull King 1. The window is as tall as its players, up to the room left | routed to /visual-validation | routed |
| D11 | Skull King 1. The portraits are 64 px at 375 px | routed to /visual-validation | routed |
| D12 | Pragma 48. The line and its sheet on a phone, with a lone long name | routed to /visual-validation | routed |
| D13 | Pragma 48. The names are written up to 60 characters and counted beyond | "names the setlists up to 60 characters in all, and lists them apart beyond" at pragma routes/catalog/song-page.core.test.ts; 29 + 2 + 29 is `written`, one more is `counted` | PASS |
| D14 | Pragma 48. A lone setlist with a longer name is counted, in the singular, and its sheet names it | "counts a lone setlist in the singular when its name is too long for the page" at pragma components/molecules/SongSetlistsLine.test.tsx:27; line 29 `{ name: 'In 1 setlist' }`, line 30 `.toBe(`${LONG_NAME}, 2026`)` | PASS |
| D15 | Pragma 48. Several setlists are counted in the plural, and the sheet names them all | "counts setlists with long names, and names them all in a sheet on a tap" at SongSetlistsLine.test.tsx:33; `{ name: 'In 2 setlists' }`, then `.toEqual([LONG_NAME, 'Bars of the old town'])` | PASS |
| D16 | Pragma 48. A setlist without a name reads its stand-in | "gives a setlist without a name its stand-in" in song-page.core.test.ts; `names: 'Concert, Untitled setlist'` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff --stat` lists no file under `api/` or `domain/`: components, one site core file, catalogues, one stylesheet, tests and documents. The changed files add no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The Skull King spec does not name the pragma change this diff carries. Behaviour 48 of the pragma spec does, so nothing is unspecified.
- The signed-in home and the error under « Jouer » were not measured here, because the server ran without its API.

## Verdict: PASS
