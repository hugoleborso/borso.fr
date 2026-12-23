# Technical validation — Every Skull King screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T01:31:20+00:00
- Round: 1
- Reviewed: 701e02038f70faed14ac8db416128dc507685c61
- Touched workspaces: @borso-app/skull-king (site only)

Scope: the branch also carries talos, banana-rush, the lint rules, the hooks and specs of other apps. This spec names none of them, so this report covers the 28 files under `apps/skull-king/` and nothing else.

12 use cases routed to /visual-validation; out of scope for this report. They are the rows of category D whose verdict says so.

Paths below are relative to `apps/skull-king/site/src/`. `organisms/`, `molecules/` and `atoms/` stand for `components/organisms/` and so on.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The players are the one list of home, between the title and the bottom block | organisms/HomeScreen.tsx:91, 96 | `flex h-svh w-full max-w-lg flex-col gap-4` / `<ScrollList className="grid flex-1 grid-cols-4 content-start …">` | PASS |
| A02 | Behaviour 1 | The name field sits under the list | organisms/HomeScreen.tsx:145-149 | `</ScrollList>` then `{isNaming ? ( <form className="m-0 flex gap-2 px-4"` | PASS |
| A03 | Behaviour 2 | The strip leaves home, a button named « Mes parties » opens a sheet | organisms/HomeScreen.tsx:227-239, 271 | `aria-label={t('account.myGames')}` … `setIsGamesOpen(true)`; `MyGamesStrip.tsx` deleted, no reference left | PASS |
| A04 | Behaviour 2 | The key button is for a signed-out player only, the games button needs a game | organisms/HomeScreen.tsx:215-227 | `{account === null ? (` / `{recentGames.length === 0 ? null : (`. Signing out empties the games: `queryClient.removeQueries({ queryKey: accountKeys.games() })` in lib/queries/account.queries.ts | PASS |
| A05 | Behaviour 2 | Same cards, two columns, newest first | organisms/MyGamesSheet.tsx:18; organisms/HomeScreen.tsx:58 | `<ScrollList className="grid grid-cols-2 gap-2 p-0">` / `sortNewestFirst(myGames.data ?? [])`. `MyGameCard` keeps the card's markup | PASS |
| A06 | Behaviour 3 | Two tabs, « Traits » first, colours and skin tones on the other | organisms/PirateSheet.tsx:32, 74-122 | `useState<PirateTab>('traits')`; `<PirateEditor>` in one panel, `<MarkPicker>` and `<SkinTonePicker>` in the other | PASS |
| A07 | Behaviour 3 | Each part on one line, its name between two arrows of 44 px, names kept | molecules/PirateEditor.tsx:29-48 | `size="stepSquare"` (`size-11`), `t('pirate.previous', { part: partName })`, `t('pirate.next', { part: partName })` | PASS |
| A08 | Behaviour 4 | Gap from 14 px to 8, rows become a list | organisms/BiddingScreen.tsx:50 | `<ScrollList className="flex flex-1 flex-col gap-2 px-4 py-1.25">` with `<li key={player.id}` | PASS |
| A09 | Behaviour 4 | The error shows in the footer | organisms/BiddingScreen.tsx:86-87 | `<footer …>` then `<ErrorNote code={readRejectionCode(writeEntry.error ?? movePhase.error)} />` | PASS |
| A10 | Behaviour 5 | The result cards are the items of one list, unchanged | organisms/ScoringScreen.tsx:83 | `<ScrollList className="flex flex-1 flex-col gap-2 px-4 pt-0 pb-2">`, `<li key={player.id}><ResultCard`; `ResultCard.tsx` is not in the diff | PASS |
| A11 | Behaviour 5 | The error shows in the footer | organisms/ScoringScreen.tsx:154-157 | `<footer …><ErrorNote code={readRejectionCode(writeEntry.error ?? writeRound.error ?? movePhase.error)}` | PASS |
| A12 | Behaviour 6 | Two tabs, « Classement » first | organisms/ScoresScreen.tsx:48, 68 | `useState<ScoresTab>('ranking')`; `{ id: 'ranking', label: t('scores.ranking') }` | PASS |
| A13 | Behaviour 6 | The rounds scroll under the row of players | molecules/ScoreGrid.tsx:103-133 | `min-h-0 overflow-auto panel`, `sticky top-0 z-10 grid bg-panel py-2`, rounds in an `<ol>` | PASS |
| A14 | Behaviour 7 | The large portrait leaves, the crown is on each winner's tile, « Vainqueur » is announced | molecules/RankingTile.tsx:27, 40; lib/game-scores.core.ts:52 | `isWinner ? t('scores.winner') : null`; `<Glyph name="crown" className="absolute top-1 right-1 …" />`; `game.phase === 'finished' ? leaderIds : []` | PASS |
| A15 | Behaviour 8 | `Sheet` sets the text colour of the app | atoms/Sheet.tsx:21 | `bg-scrim p-0 text-text backdrop:bg-transparent`; `--color-text: #f1e3c8` | PASS |
| A16 | Behaviours, last paragraph | `common.scores`, `common.done`, `account.openGame`, `scores.cell` do not change | i18n/fr.json, i18n/en.json | None of the four keys is in the diff | PASS |
| A17 | Goal | No API, data or action changes | `git diff --name-status -- apps/skull-king` | Every path is under `site/src/` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed ts and tsx files>` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b'` and a grep of `as` | `any` appears only in test titles; no other assertion | PASS |
| B03 | Standards checklist, every other `reviewer` bullet | Each changed source file read in full | No other finding. The two new scroll exceptions name their list (ScrollList.tsx:14, ScoreGrid.tsx:105), and page heights use `svh` as standard 08 asks | PASS |
| B04 | The blueprint a file claims, `atom-plain`: "imports no other component and knows no domain type"; standard 05, *The atom*: "no domain knowledge" | read in full | `import { type PirateAvatar, SKIN_TONES } from '@domain/pirate-avatar.core';` at atoms/SkinTonePicker.tsx:2, under `// @FollowsBlueprint atom-plain`; Introduced: this branch; Fix size: one file (as a molecule it would need an atom to compose) | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose` | 0 | PASS. 14 files, 159 tests, with the six new test files (Sheet, BiddingScreen, HomeScreen, PirateSheet, ScoresScreen, ScoringScreen) and `game-scores.core.test.ts`; coverage 100% |
| C02 | @borso-app/skull-king | e2e | - | not run: no api/ or domain/ file changed |
| C03 | @borso-app/skull-king | `scripts/mutate-changed.sh 95a0b8cc788213457d6e43ba4cf61ee678ee83bc apps/skull-king` | 0 | PASS. 119 killed, 0 survived |
| C04 | @borso-app/skull-king | `pnpm --filter @borso-app/skull-king run typecheck` | 0 | PASS |
| C05 | @borso-app/skull-king | Sibling test of each `*.utils.ts` | - | PASS. `session-cookie`, `join-code` and `sw-cache` each have one |

## D. Test coverage of spec

Rows marked "probe" were checked by breaking the code: the named test failed, and the file was restored.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: « Jouer », the code field and the name field are outside the list that scrolls | `'scrolls the players alone, and keeps the name field, Jouer and the code out of them'` organisms/HomeScreen.test.tsx:27-33: `players?.contains(control)` equals `[false, false, false]` | PASS |
| D02 | 1: the name field sits under the list, above « Jouer » | same test, :34: `isBefore(nameField, play)` | PASS |
| D03 | 1: title and buttons stay in view with sixteen players | browser layout | routed to /visual-validation |
| D04 | 1: opening the name field does not move the buttons | browser layout | routed to /visual-validation |
| D05 | 2: the button beside the code field opens a sheet with the games, newest first (probe) | `'opens the account games in a sheet, newest first, from a button beside the code field'` HomeScreen.test.tsx:46, 51: `listNamed('dialog[open] li button')` equals NEWE then OLDE | PASS |
| D06 | 2: the games button takes the place of the key button when signed in (probe) | same test, :47: two buttons in the form, games and join | PASS |
| D07 | 2: only a signed-out player sees the key | `'draws the key and no games button for a signed-out player'` HomeScreen.test.tsx:64-65 | PASS |
| D08 | 2: no button without a game (probe) | `'draws no games button for an account without a game'` HomeScreen.test.tsx:59 | PASS |
| D09 | 2: two columns, only the cards scroll, a tap opens the game | browser layout and navigation | routed to /visual-validation |
| D10 | 3: the sheet opens on « Traits » with the ten parts (probe) | `'opens on the ten parts and keeps the colours out of reach behind their tab'` PirateSheet.test.tsx:32-33: 20 arrows | PASS |
| D11 | 3: « Couleurs » holds the colours and the skin tones | same test, :38: groups `Couleur`, `Teint` | PASS |
| D12 | 3: the name, the bin and « Terminé » stay on both tabs | `'keeps the name, the bin and the way out outside both tabs'` PirateSheet.test.tsx:51 | PASS |
| D13 | 3: the portrait stays on both tabs | **structural:** `<PlayerMark … size="hero" />` at PirateSheet.tsx:55 is drawn unconditionally, before both panels. The test of D12 does not name it | PASS |
| D14 | 3: the name of a part is between its arrows, `pirate.previous` and `pirate.next` stay | `'draws the name of a part between its two arrows, and an arrow changes the part'` PirateSheet.test.tsx:62-67 | PASS |
| D15 | 3: arrows 44 px wide, the sheet fits | browser layout | routed to /visual-validation |
| D16 | 4: the rows are one list of eight | `'lists one row per player and scrolls nothing else'` BiddingScreen.test.tsx:15-16 | PASS |
| D17 | 4: a refused bid shows in the footer, not in the list (probe) | `'shows a refused bid in the footer, outside the list'` BiddingScreen.test.tsx:25-26 | PASS |
| D18 | 4: eight bids measure 667 of 667, and the list scrolls under an error | browser layout | routed to /visual-validation |
| D19 | 5: the cards are the items of one list | `'makes the result cards the items of one list'` ScoringScreen.test.tsx:15-18 | PASS |
| D20 | 5: an error shows in the footer (probe) | `'shows a refused write in the footer, outside the list'` ScoringScreen.test.tsx:23-24 | PASS |
| D21 | 5: the page does not scroll and the scan answers nothing | browser layout | routed to /visual-validation |
| D22 | 6: « Classement » opens first, « Manches » holds the table (probe) | `'opens on the ranking and keeps the rounds behind their tab'` ScoresScreen.test.tsx:22-28 | PASS |
| D23 | 6: the button at the bottom is outside the tabs | same test, :29: `getNamed('button', 'Manche 9').closest('[role="tabpanel"]')` is null | PASS |
| D24 | 6: the rounds scroll under the row of players (probe) | `'scrolls the rounds under a row of players that stays in view'` ScoresScreen.test.tsx:38-42 | PASS |
| D25 | 6: the row of players stays visible while the rounds move | browser layout | routed to /visual-validation |
| D26 | 6: eight players fit sideways | browser layout | routed to /visual-validation |
| D27 | 6: the tiles fit the height left on the phone | browser layout | routed to /visual-validation |
| D28 | 7: the large portrait leaves, the crown is on the winner's tile, « Vainqueur » is announced (probe) | `'crowns the tile of each winner once the game is finished'` ScoresScreen.test.tsx:47-52 | PASS |
| D29 | 7: a tie crowns each winner | `'names every leader once the game is finished'` lib/game-scores.core.test.ts:205: `['p1', 'p2']`. The tile reads `winnerIds.includes(standing.player.id)`. No component test draws a tie | PASS |
| D30 | 7: nobody is crowned during a game | `'crowns nobody while the game is played'` ScoresScreen.test.tsx:81 | PASS |
| D31 | 7: the crown does not cover the portrait or the name | browser layout | routed to /visual-validation |
| D32 | 8: `Sheet` sets the text colour (probe) | `'sets the text colour of the app, which a dialog does not inherit'` atoms/Sheet.test.tsx:14 | PASS |
| D33 | 8: « Manche 1 » and the counts show in cream | computed style | routed to /visual-validation |
| D34 | Out of scope: the invitation, the account sheet and the correction sheet still fit | browser layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state in a process? | `git diff <base>...HEAD --name-status -- apps/skull-king` lists only `site/src/` files, so no service, repository or controller changed. New state is `useState` for a tab and an open sheet (HomeScreen.tsx:50, PirateSheet.tsx:32, ScoresScreen.tsx:48) | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — `SkinTonePicker` is filed and marked as a plain atom, but reads the domain's skin tones and pirate type.

## Notes

- The spec is incomplete on one point. The « Manches » tab carries a dot named « une manche ne tombe pas juste » when a closed round is unbalanced (ScoresScreen.tsx:68-77, tested at ScoresScreen.test.tsx:55). No behaviour names it. It keeps visible a warning the table showed before it moved behind a tab.
- The spec says no text changes. The English `scores.continueBlocked` lost "above", because the round is now in another tab. The French sentence never said it.
- The spec says "No test reads these screens". That was true at the base. The branch adds six component test files.
- Standard 10 asks for Testing Library queries by role. The new tests use `querySelector` and class names through `lib/screen-stage.test-utils.tsx`, and skull-king does not depend on Testing Library. Is a second way of testing components wanted, or should the app take the library six others already use? No `reviewer` bullet covers it.
- Should `SectionTabs` link each tab to its panel (`aria-controls`) and move with the arrow keys, as the `tab` role leads a screen reader user to expect? Each tab is a button Tab reaches, so nothing is out of reach.

## Verdict: PASS
