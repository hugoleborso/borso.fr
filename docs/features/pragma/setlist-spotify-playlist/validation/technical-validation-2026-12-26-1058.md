# Technical validation — A member turns a setlist into a Spotify playlist the band listens to in order

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/happy-hamilton-ysc8kj (reviewed in `worktree-agent-ad4d0380fd776a382`)
- Base: f1948f29a76921f6991934f1934de6dcea94ec5b
- Run at: 2026-12-26T11:03:22Z
- Round: 1
- Reviewed: 5a03c6a6eda6f4d28d3bc0c3a109706df909c373
- Touched workspaces: @borso-app/pragma (site only)

This is round 1 on a revision. The branch adds no earlier report, so the base is the merge base with `origin/main`. The diff is smaller than the spec: it amends the spec with the Spotify logo (the paragraph under the menu mockup, the line under the count mockup, one row of the decisions table) and changes three site files and one test. Every other row of the spec stands in [`technical-validation-2026-12-26-0329.md`](./technical-validation-2026-12-26-0329.md) and is left out here.

The amendment has no *Files to change* entry and no plan. Its rows are built from its own claims, and the files are taken from the diff.

0 use cases routed to /visual-validation; out of scope for this report. The amendment changes no bullet of *Use cases / edge cases*, and the *Test strategy* list of visual assertions predates it and does not name the logo. Category D is built from the amendment's three claims.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Amendment | spec amended after the plan; files taken from the diff | `git diff f1948f29...HEAD --stat` | `Menu.tsx`, `Menu.test.tsx`, `SetlistHeaderActions.tsx`, `SongsOffSpotifySheet.tsx`, `spec.md` | PASS |
| A01 | Result, line 36 | "In all three states `♫` is the Spotify logo in its brand colour, in place of a menu icon" | apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx:83-90 | `icon: 'music',` / `brand: 'spotify',` / `tone: 'default',` / `...(spotifyEntry.canExport ? { onSelect: exportPlaylist } : { hint: … })`. The brand sits outside the spread, so the dimmed, create and update entries all carry it | PASS |
| A02 | Result, line 36 | The logo replaces the menu icon, in the brand colour | apps/pragma/site/src/components/molecules/Menu.tsx:115-119, apps/pragma/site/src/components/atoms/BrandLogo.tsx:34,55 | `{item.brand === undefined ? (<Icon name={item.icon} … />) : (<BrandLogo brand={item.brand} />)}` and `spotify: '#1ed760',` with `fill={BRAND_COLORS[brand]}` | PASS |
| A03 | Result, line 46, and decision "Which icon the menu entry and the count carry" | "The `♫` before the count is the Spotify logo too" | apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx:29-30 | `<BrandLogo brand="spotify" size={14} />` then `{t('setlist.spotify.leftOut', { count: songs.length })}` | PASS |
| A04 | Result, line 36, and the decision's answer | "Wherever a setlist screen names Spotify, the logo sits before the words" | apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx:18,33 and apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx:183-184 | `const title = t('setlist.spotify.leftOutTitle');` then `<Sheet title={title} label={title} …>` renders "Absents de Spotify" with no logo. `<p ref={noticeLine} …>{t(notice.messageKey)}</p>` renders "Spotify a refusé la playlist. Réessaie.", "Aucun morceau n’est sur Spotify.", "Spotify n’est pas connecté." and "La connexion à Spotify a expiré." with no logo | UNVERIFIABLE |
| A05 | Decision's answer | "as the Band row and the playlist button already show it" | apps/pragma/site/src/components/organisms/BandSpotifyRow.tsx:29, apps/pragma/site/src/components/molecules/SpotifyPlaylistLink.tsx:28 | `<BrandLogo brand="spotify" />` and `<BrandLogo brand="spotify" size={LOGO_PIXELS} />`, both untouched by the diff | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/molecules/Menu.tsx apps/pragma/site/src/components/molecules/Menu.test.tsx apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx` | no output, exit 0 | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -n " as "` on the four changed files | `grep -nw any` prints nothing. The ` as ` matches are import aliases (Menu.tsx:3-5), `as const` (Menu.tsx:70, SetlistHeaderActions.tsx:38,64,91,137) and a test title (Menu.test.tsx:79) | PASS |
| B03 | Standards checklist, every `reviewer` bullet, on `Menu.tsx`, `SetlistHeaderActions.tsx` and `SongsOffSpotifySheet.tsx` read in full | read in full, with `scripts/blueprint.sh show molecule-presentational` for `Menu.tsx` | No finding. The diff adds no comment, no boolean, no text, no key, no effect, no size on the viewport and no disable comment. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |
| B04 | Standard 10: "a test name states the behaviour and the condition" | read apps/pragma/site/src/components/molecules/Menu.test.tsx:107 | `it('shows the logo of a brand in place of the icon when an item names one', …)` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed f1948f29a76921f6991934f1934de6dcea94ec5b --coverage --reporter=verbose` | 0. 22 test files, 361 tests passed. The feature's own: `site/src/components/molecules/Menu.test.tsx` (9), `site/src/components/organisms/SongsOffSpotifySheet.test.tsx` (2), `site/src/routes/setlists/setlist-spotify-export.test.tsx` (5), `site/src/routes/setlists/SetlistEditorPage.test.tsx` (14) | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` under `apps/pragma` has a sibling `*.utils.test.ts` | a `find` over `apps/pragma` printed no file without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A menu item that names a brand shows its logo in the brand colour in place of the icon | `it('shows the logo of a brand in place of the icon when an item names one', …)` at apps/pragma/site/src/components/molecules/Menu.test.tsx:107. Failing assertion at :127, `expect(branded?.getAttribute('fill')).toBe('#1ed760');`, and :128 for the item with no brand | PASS |
| D02 | The logo holds in the dimmed state of a menu item as in the two tappable ones | **structural:** the branch at apps/pragma/site/src/components/molecules/Menu.tsx:115, `item.brand === undefined ? … : <BrandLogo brand={item.brand} />`, reads no `hint` and no `onSelect`, so the three entry shapes take the same path | PASS |
| D03 | The setlist's Spotify menu entry carries the Spotify logo (not connected, create, update) | (none found). Deleting `brand: 'spotify',` at apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx:86 puts the music note back, and `vitest run --project core` on `SongsOffSpotifySheet.test.tsx`, `setlist-spotify-export.test.tsx` and `SetlistEditorPage.test.tsx` still passes 21 of 21 (probe run, file restored) | FAIL (blocking) |
| D04 | The Spotify logo sits before the count of songs left out | (none found). Deleting `<BrandLogo brand="spotify" size={14} />` at apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx:29 leaves the count with no logo, and the same three test files still pass 21 of 21 (same probe). `SongsOffSpotifySheet.test.tsx:24` finds the button by its name only, and the logo is `aria-hidden` | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state | `git diff f1948f29a76921f6991934f1934de6dcea94ec5b...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The four changed source files are site components, and the diff adds no module-level variable: its only additions are `readonly brand?: BrandName;` at Menu.tsx:18,27,37, the branch at Menu.tsx:115-119, `brand: 'spotify',` at SetlistHeaderActions.tsx:86 and `<BrandLogo … />` at SongsOffSpotifySheet.tsx:29 | PASS |

## Blocking findings

- D03 — no test fails when the setlist's Spotify menu entry loses its logo. Removing `brand: 'spotify',` from `SetlistHeaderActions.tsx:86` shows the music note again, the defect the amendment was written to remove, with every test green.
- D04 — no test fails when the count of songs left out loses its logo. Removing the `BrandLogo` line from `SongsOffSpotifySheet.tsx:29` leaves every test green.

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A04 is UNVERIFIABLE because two lines of the spec disagree on the scope. The sentence at line 36 and the decision's answer say "wherever a setlist screen names Spotify". The decision's question names only "the menu entry and the count", and the mockups draw `♫` only on the menu entry, the header button and the count. Read as written, five texts of the setlist screen name Spotify with no logo: the sheet title "Absents de Spotify" (`setlist.spotify.leftOutTitle`) and the four notices `setlist.spotify.refused`, `.noSong`, `.notConnected` and `.connectionExpired`. Read as the question scopes it, the code is complete. The spec needs one of the two: the sentence narrowed to the menu entry and the count, or the logo on those five texts. `Sheet` takes its `title` as a `ReactNode` (apps/pragma/site/src/components/molecules/Sheet.tsx:12), so the sheet title can carry one.
- `SetlistHeaderActions.tsx:85` still passes `icon: 'music'`, which `Menu.tsx:115` never renders once `brand` is set, because `icon` stays required on the three entry types. Should an entry name either an icon or a brand, so the music note cannot come back by removing one line?
- `Menu.tsx:115-119` ignores `isIconHidden` on an entry that names a brand. No caller sets both today (`grep -rn "brand:" apps/pragma/site/src` finds the one caller). Is a hidden branded entry meant to keep its logo?
- C01 exits 0, and its coverage table prints `All files | 0` and `Statements : Unknown% ( 0/0 )`. The run names 22 test files, so it is a pass, and the empty table is logged as friction.

## Verdict: FAIL
