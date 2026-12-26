# Technical validation — Every screen fits in Safari on a small phone

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/screens-fit-safari-1798221087
- Base: 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd
- Run at: 2026-12-26T03:59:33+00:00
- Round: 1
- Reviewed: 1ef0423bf48a352c4f0d265d5227f92bb41ab212
- Touched workspaces: @borso-app/archipel, @borso-app/banana-rush, @borso-app/borso-fr, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos

The spec is in the short form. A comes from its behaviours, its table and its list of visible changes. Files come from the diff.

7 use cases routed to /visual-validation; out of scope for this report. Most tests outside Archipel read class names or compute heights from the stylesheet. They do not lay a page out, so the pixel claims need the visual pass.

Browser evidence below was taken in Chromium against the local Pragma server, with `scripts/dev-server.sh start pragma` and its seed. Paths are relative to `apps/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | "Nothing visible or doable at 375 by 667 disappears at 375 by 540, and nothing is cut or covered" (Pragma) | pragma/site/src/components/atoms/RecordName.tsx:14-18 | `one: 'low-phone:line-clamp-1'`, applied to every name whatever its length. Seed data, `/inspirations`: "former member" (13 characters) is whole at 375x667 and reads "former…" at 375x540 and 375x553. `/setlists/:id`: the title "I Still Haven't Found What I'm Looking For" (42 characters) is whole on two lines at 667 and reads "I Still Haven't Found Wha…" at 540. `/catalog` and `/sessions/:id` cut the same title. `/sessions` cuts the 40-character venue "La Maroquinerie, 23 rue Boyer, Paris 20e". The spec allows a cut only past 48 characters. Introduced: this branch. | FAIL (blocking) |
| A02 | Table, Archipel | One row of opponents, a smaller board, names cut sooner in a replay, the trade tray off the end-turn button | archipel/site/src/components/organisms/OwnOfferTray.tsx:42; archipel/site/src/styles/tokens.css:396; archipel/site/src/components/molecules/replay/RecordLogLine.tsx:44 | `@custom-variant short (@media (height < 41.6875rem));` and `<span className="truncate leading-4" title={nameSeat(seat)}` | PASS |
| A03 | Table, Banana Rush | Texts of 8 and 10 px become 11 px, tighter cards | banana-rush/site/src/styles/tokens.css:7 | `--text-tiny: 0.6875rem;` | PASS |
| A04 | Table, Skull King | Abilities beside the bonuses, smaller card pictures | skull-king/site/src/styles/tokens.css:3 | `@custom-variant short (@media (height < 667px));`, held by skull-king/site/src/small-window.test.tsx:113 | PASS |
| A05 | Table, Borsouvertures | Spacing and the coach's size, two rows in the library lists | borsouvertures/site/src/components/molecules/GameList.tsx:13 | `'relative [--game-row-height:5.5rem] shorter:[--game-row-height:4.5rem]'` | PASS |
| A06 | Table, borso-fr | Spacing and the painting's size | borso-fr/site/src/styles/tokens.css:3 | `@custom-variant shorter {`, held by borso-fr/site/src/styles/shorter-screen.test.ts:54 and :64 | PASS |
| A07 | Table, Last Loop Lépin | Gaps that shrink only when the column is full, a tighter header | last-loop-lepin/site/src/screens-fit-safari.test.tsx:108 | `it('1. shrinks the gaps of a page before anything else'` | PASS |
| A08 | Table and changes, Mois des darons | The goals scroll alone, the poster is about 328 px at 1280x720 | mois-des-darons/site/src/components/organisms/CountdownPanel.tsx:39 | `lg:min-h-[clamp(20rem,100svh-24.5rem,27rem)]`, which is 720 - 392 = 328 px | PASS |
| A09 | Table and changes, Talos | Labels at 11 px, a map that draws fewer neighbours, the offline settings fit | talos/site/src/components/organisms/around-label.core.ts:12; talos/site/src/styles/tokens.css:5 | `export const LABEL_FONT = {`; its test reads `600 11px` | PASS |
| A10 | Changes, Last Loop Lépin | Steps of "M'alerter" and the new password open in a sheet | last-loop-lepin/site/src/components/molecules/HomeScreenHint.tsx:13; last-loop-lepin/site/src/components/organisms/RegistrationsPanel.tsx:210 | `<BottomSheet title={title} closeLabel={closeLabel} onClose={onClose}>` | PASS |
| A11 | Changes, Last Loop Lépin | Runner discs of the elevation chart are 24 px | last-loop-lepin/site/src/components/organisms/ElevationProfile.tsx:25 | `'absolute size-6 -translate-x-1/2 -translate-y-1/2 …'` | PASS |
| A12 | Changes, Last Loop Lépin | No "no edition announced" before the server has answered | last-loop-lepin/site/src/components/organisms/spectator.core.ts:95 | `if (!hasReadEdition) return false;` | PASS |
| A13 | Changes, Pragma | A name past 48 characters is cut and keeps its text as a title | pragma/site/src/lib/title-size.utils.ts; pragma/site/src/components/atoms/RecordName.tsx | `return name.length > LONGEST_NAME_SHOWN_WHOLE;` and `title={name}` | PASS |
| A14 | Changes, Pragma | The quick sign-in button says "Connexion rapide" | pragma/site/src/i18n/fr.json:75 | `"passkeyLogin": "Connexion rapide",` | PASS |
| A15 | Changes, borso-fr | Closed Mondrian settings take no keyboard focus | borso-fr/site/src/art/mondrian/mondrian-labels.core.ts:52 | `'-translate-y-[101%] max-atelier-desk:invisible'` | PASS |
| A16 | Behaviour 5 | Same look at 375x667 unless a row says otherwise (Skull King bonuses) | skull-king/site/src/components/molecules/BonusStrip.tsx:25 | `gap-1 sm:gap-1.5` was a gap of 6 px at every width. At 375x667 the six bonus cards of 48 px need 318 px with the old gap and 308 px with the new one, in a room of about 317 px (computed from the classes). They go from two lines to one, and no row of the spec says so. Introduced: this branch. | FAIL (non-blocking) |
| A17 | Behaviour 6 | Pragma's public landing ticket is unchanged | pragma/site/src/screens-fit-safari.test.tsx:70 | `PUBLIC_LANDING_FILES` holds `PreviewImage.tsx`, `ConcertTicket.tsx` and `ConcertsLandingPage.tsx`, with no low-phone class in them | PASS |
| A18 | Behaviour 7 | Every control reachable at 320x568 and 667x375 | banana-rush/site/src/components/organisms/AppShell.tsx:17; pragma/site/src/styles/tokens.css:97 | `min-h-dvh flex-col` in place of `h-dvh … overflow-hidden`; `@custom-variant cramped-room` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <415 changed ts and tsx files>` | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of ` as ` on the added lines | Only prose, test titles and `expect.any(String)` | PASS |
| B03 | Standards checklist (08-styling): "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `flex min-h-dvh flex-col bg-cream` at banana-rush/site/src/components/organisms/AppShell.tsx:17. The page was locked and now scrolls, so Safari's bar can collapse and the shell then grows under the thumb. Introduced: this branch (`h-dvh` before). Fix size: one line, and the test at banana-rush/site/src/narrow-window.test.tsx:17 that asserts it. | FAIL (non-blocking) |
| B04 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read in full | `it('11. scrolls the page under a floor …'` at last-loop-lepin/site/src/screens-fit-safari.test.tsx:220 names a behaviour 11, and the spec stops at 7. Introduced: this branch. Fix size: one line. | FAIL (non-blocking) |
| B05 | Standards checklist (12-linting): the reason on a disable comment is checkable | read each added comment | Each names the one list, or a phone held sideways, for example "the one list of the countdown, the goals of the members" | PASS |

## C. Tests pass

`<base>` is 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd. Each core command is `pnpm --filter <pkg> run test:core --changed <base> --coverage --reporter=verbose`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | core, 85 files, 1170 tests | 0 | PASS |
| C02 | @borso-app/archipel | `vitest run --config vitest.browser.config.ts` on short-phone, short-table and scrolled-phone, 53 tests | 0 | PASS |
| C03 | @borso-app/banana-rush | core, 6 files, 23 tests | 0 | PASS |
| C04 | @borso-app/borso-fr | core, 6 files, 55 tests | 0 | PASS |
| C05 | @borso-app/borsouvertures | core, 38 files, 247 tests | 0 | PASS |
| C06 | @borso-app/last-loop-lepin | core, 19 files, 268 tests | 0 | PASS |
| C07 | @borso-app/mois-des-darons | core, 15 files, 158 tests | 0 | PASS |
| C08 | @borso-app/pragma | core, 136 files, 1184 tests, run twice | 1, then 0 | FAIL (blocking) |
| C09 | @borso-app/skull-king | core, 8 files, 39 tests | 0 | PASS |
| C10 | @borso-app/talos | core, 34 files, 306 tests | 0 | PASS |
| C11 | all nine | e2e | not run: no api/ or domain/ file changed | PASS |
| C12 | all nine | each `*.utils.ts` has a sibling test | none missing | PASS |

C08, first run. All 1184 tests passed and vitest still exited 1 on one uncaught error:

```text
ReferenceError: window is not defined
 ❯ apply site/src/components/molecules/latest-text-save.hook.ts:43:5
 ❯ send site/src/components/molecules/latest-text-save.hook.ts:53:5
 ❯ Timeout._onTimeout site/src/components/molecules/latest-text-save.hook.ts:74:9
This error originated in "site/src/routes/sessions/PracticeModePage.test.tsx" test file.
```

The likely path, read from the code: the test "keeps the note sheet open over its text when another member removes …" types a note at `PracticeModePage.test.tsx:285` and never closes the sheet. The hook's 600 ms timer is not cleared on unmount. The four tests after it took 349 ms in that run, so the environment was gone when the timer fired. A dev server and a browser ran on the machine at the time. Six runs of the file alone passed. Neither the hook nor that test was changed by this branch, so the defect is pre-existing, but it can turn this branch's CI red.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1. No page, sheet, dialog or form scrolls at 375x540 (Archipel) | `'shows whole, with two rows or more of a list that scrolls'` at archipel/browser/short-phone.browser.test.ts:52; `expect(scrolling).toEqual([]);` | PASS |
| D02 | B1. The same for the eight other applications, as laid out | layout | routed to /visual-validation |
| D03 | B2. A scrolling list shows two whole rows | Archipel: short-phone.browser.test.ts:52, `expect(fewestWholeRows).toBeGreaterThanOrEqual(FEWEST_ROWS);`. Talos: short-screen.test.ts:191. Mois des darons: CountdownPanel.test.tsx, `'fits $width x $height with two whole goals in sight…'` | PASS |
| D04 | B2. The same as laid out in the other applications | layout | routed to /visual-validation |
| D05 | B3. Nothing disappears at 540 | Talos short-screen.test.ts:201, `expect(listFilesMatching(HIDING_PATTERN)).toStrictEqual([]);`. Last Loop Lépin screens-fit-safari.test.tsx:159, `expect(removing).toEqual([]);`. Pragma screens-fit-safari.test.tsx:228 for the four task labels | PASS |
| D06 | B3. Nothing is cut at 540 (Pragma) | None. The tests hold the opposite: `'cuts a name only where its whole text is kept as a title'` (screens-fit-safari.test.tsx:137) and `:180` accept a clamp at 540. `:151` checks a 48-character name only against the `compact-screen` clamp, and passes while the same name carries `low-phone:line-clamp-1`. A 42-character title is cut with every test green (A01) | FAIL (blocking) |
| D07 | B3. Nothing is covered at 540 | Archipel: `'covers no button with an own offer and its answers, in $game'` at archipel/browser/short-table.browser.test.ts:52; `expect(await measureCornerGap(table.page)).toBeGreaterThanOrEqual(0);` | PASS |
| D08 | B3. The same in the other applications | layout | routed to /visual-validation |
| D09 | B4. Buttons stay at 44 px, or at their size at 667 | Archipel short-phone.browser.test.ts:62, `expect(short.controls).toEqual(controls);`. Skull King small-window.test.tsx:242, `expect(Math.min(...heights)).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);` | PASS |
| D10 | B4. No text under 11 px | Banana Rush small-window.test.tsx:201, `expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_TEXT);`. The same check is in borso-fr, Borsouvertures, Talos and Last Loop Lépin | PASS |
| D11 | B5. Same look at 375x667 and 1280x720 | Archipel short-phone.browser.test.ts:70 compares heights. The others assert that the variant does not apply, such as Talos short-screen.test.ts:254 | PASS |
| D12 | B5. The same pixels as before in the other applications | layout | routed to /visual-validation |
| D13 | B6. The concert ticket is unchanged | `'leaves %s of the public landing as it was'` at pragma/site/src/screens-fit-safari.test.tsx:297; `expect(listLowPhoneClasses(file)).toEqual([]);` | PASS |
| D14 | B7. Every control reachable at 320x568 and 667x375 (Archipel) | `'brings every control of $name into view'` at archipel/browser/scrolled-phone.browser.test.ts:35; `expect(await listOutOfReach(page)).toEqual([]);` | PASS |
| D15 | B7. The same in the other applications | layout | routed to /visual-validation |
| D16 | Last Loop Lépin: the steps open in a sheet | screens-fit-safari.test.tsx:92, `'1. tightens every page, and opens the steps to the home screen above the page'` | PASS |
| D17 | Last Loop Lépin: a new password opens in a sheet | RegistrationsPanel.test.tsx:68; `expect(screen.getByRole('list').querySelector('input')).toBeNull();` | PASS |
| D18 | Last Loop Lépin: discs of 24 px | layout | routed to /visual-validation |
| D19 | Last Loop Lépin: nothing announced before the answer | App.test.tsx:75; `expect(screen.queryByText('Aucune édition annoncée')).toBeNull();` | PASS |
| D20 | Mois des darons: goals scroll in their own list | CountdownPanel.test.tsx, `'gives the height it has to a list of goals that scrolls, whatever the count of members'`; `arrayContaining(['min-h-0', 'overflow-y-auto'])` | PASS |
| D21 | Mois des darons: poster of about 328 px at 1280x720 | CountdownPanel.test.tsx, `'leaves the goals of eight members whole on a small computer'`; `expect(poster + EIGHT_MEMBERS_AND_THE_BAR).toBeLessThanOrEqual(COMPUTER.height);` | PASS |
| D22 | Skull King and Banana Rush: whole rows at the bottom of a list | layout. Skull King narrow-window.test.tsx:52 holds it for home | routed to /visual-validation |
| D23 | Talos: map labels at 11 px | around-label.core.test.ts:121; `expect(buildLabelFont('title', 1)).toMatch(/^600 11px …/)` | PASS |
| D24 | Talos: a long offline settings page fits | short-screen.test.ts:153, `'keeps the settings above the tab bar at $height pixels in the state $name'` | PASS |
| D25 | Pragma: a name past 48 characters is cut and keeps its title | screens-fit-safari.test.tsx:151; `expect(screen.getByTitle(LONG_NAME).classList.contains(cut)).toBe(true);` | PASS |
| D26 | Pragma: "Connexion rapide" | structural: a fixed catalogue entry at pragma/site/src/i18n/fr.json:75 | PASS |
| D27 | borso-fr: closed settings leave the keyboard order | mondrian-labels.core.test.ts:44; `toBe('-translate-y-[101%] max-atelier-desk:invisible')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state in an API? | `git diff <base>...HEAD --stat -- '*.service.ts' '*.repository.ts' '*.controller.ts' 'apps/*/api' 'apps/*/domain'` prints nothing | PASS |

## Blocking findings

- A01: Pragma cuts names under 48 characters at 375x540 and 375x553 that are whole at 375x667, starting with "former member" in the seed.
- D06: no Pragma test fails on that cut, and two tests hold it in place.
- C08: the Pragma core run exited 1 once in two runs, on a note timer that outlives `PracticeModePage.test.tsx`. Pre-existing.

## Non-blocking findings

- A16: Skull King's six bonuses go from two lines to one at 375x667, and the spec has no row for it.
- B03: the Banana Rush shell is sized on `dvh` in a page that now scrolls.
- B04: a Last Loop Lépin test title names a behaviour 11 that the spec does not have.

## Notes

- A01 can be settled in the code or in the spec. If cutting shorter names at 540 is wanted, it is a product call, and behaviour 3 needs a row for it. The full text is only in the `title` attribute, which a finger cannot open.
- Is `BottomSheet` in Last Loop Lépin safe on a phone held sideways? It centres its panel from 640 px wide and sets no height limit, so a panel taller than 375 px would lose its top. The two contents it holds today add up to less than that by my reading of the classes. I did not render them.
- `class-length.test-utils.ts` is the same file in Banana Rush and Skull King. The branch's friction log says the shared-package gate refused a helper imported only by tests.
- Verified in passing: with the seed, the Pragma pages that are taller than 540 px (songs, instruments, members, band, a session, a setlist and its order) scroll one list under a fixed header.

## Verdict: FAIL
