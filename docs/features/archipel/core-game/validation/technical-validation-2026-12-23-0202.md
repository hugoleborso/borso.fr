# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 6c7d6de64eb357c4be376ec0bd4b662210543267
- Run at: 2026-12-23T02:15:37+00:00
- Round: 2
- Reviewed: 305f6fcee70beed82b3b9fa656da448298b9802f
- Touched workspaces: `@borso-app/archipel`

One blocking finding. On the smallest board the app draws, the pirate hides up to 82 % of a port's coin, where the spec says the coin stays in sight. The six findings of round 1 are fixed.

This round reads `dbb8da160cd56ab84016c6915456fa63c0af9683..305f6fcee70beed82b3b9fa656da448298b9802f`. `main` was merged in that range, so the files come from the first-parent commits. The merge changed no Archipel file. The commit `305f6fcee` carries new scope, the sea drawn as a lagoon and the pirate standing beside a port, so categories A and D walk it.

5 use cases routed to /visual-validation; out of scope for this report. They are the bands that clear towards the beach, the pale foam edge, the pale grey blue of the mist, the look of the gold ring on the water, and the piece colours told apart from the tiles.

Paths are under `apps/archipel/` unless they start elsewhere. The probe files were deleted and the files changed for red probes were restored before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q.O.D. "How is the sea drawn?" | "The sea has no tile" | site/src/components/organisms/BoardDrawing.tsx, board-scene.core.ts | `<SeaTile>` and `seaTiles` are deleted. `if (tile.look === 'sea') return <LitSea centre={tile.centre} />;` keeps a chosen sea hex from reaching `TileFace` | PASS |
| A02 | Same | "and no wave pattern" | site/src/styles/tokens.css:329-336 | `@utility bg-sea-frame` holds one `radial-gradient(…)`. The SVG wave picture is gone, and `grep` finds no `sea-wave` or `sea-tile` token left | PASS |
| A03 | Same | "The water clears in bands as it nears the beaches, a pale foam edge" | site/src/components/atoms/Shoreline.tsx | `LAYERS` draws `shoal-far`, `shoal`, `shoal-near`, `foam`, `sand-deep`, `sand`, each narrower than or equal to the one before: `band: { far: 2.1, middle: 1.45, near: 0.9, foam: 0.42, sand: 0.18 }` | PASS |
| A04 | Same | "a slightly irregular coast" | site/src/lib/board/board-shore.utils.ts | `return { x: x + reach * swell(along, down), y: y + reach * swell(down, along) };`, a pure function of the place, as the plan row says | PASS |
| A05 | Same | "only the mist is drawn as tiles, in a pale grey blue" | BoardDrawing.tsx, tokens.css:86 | `{scene.hiddenTiles.map((tile) => (<HiddenTile …/>))}` and `--color-tile-hidden: #b7c8c9;` | PASS |
| A06 | Same | "A sea hex the pirate may go to is lit, and the chosen one wears a gold ring on the water" | BoardDrawing.tsx, site/src/components/atoms/LitSea.tsx | `if (!isChosen) return <LampTile centre={tile.centre} />;` and, in `LitSea`, `` stroke={`url(#${BRASS_SHEEN_ID})`} `` | PASS |
| A07 | Q.O.D. "How is a port drawn?" | "When the pirate stands on the port's hex, it keeps to one end of it" | site/src/components/organisms/board-figures.core.ts, `placePirate` | `y: centre.y + HEX_RADIUS * (isCoastBelow ? below : -above),` | PASS |
| A08 | Same | "so the coin, the resource and the rate stay in sight" | site/src/lib/board/port-placing.core.ts, `standPorts` | Failing case: a table of 5 or 6 seats with both expansions, in the 359 x 171 frame the app gives the board at 375 px wide, the pirate on port 9 of the generated map of seed `c`. He covers 70 % of the wool coin, and the rate has no resource icon there, so little is left to say « laine ». Probe on 4 maps, 44 ports, with the pirate's own pixels: 8 coins are covered by about half or more (four by 50 %, three by 70 %, one by 82 %), and rates are covered by at most 18 %. In the other five frames of that table, and in every frame of the other tables, no coin is touched and no rate loses more than 0.52 px. The spec makes 375 x 667 the minimum screen and gives no exception. The commit message states the limit truthfully, « he still hides part of the coin », but the spec does not. Fix: place him clear of the coin at that scale, or write the exception in the spec sentence. Fix size: one line for the second | FAIL (blocking) |
| A09 | Q.O.D. "How does the board open?" | "every number, port and control in sight" with the pirate at his new place | board-figures.core.ts, `placePirate` | Probe over every sea table, frame and port: his outline overlaps no number token (0 px) and no neighbouring port (0 px). He does touch the dot of a served corner, by at most 2.3 px | PASS |
| A10 | Q.O.D. "How warm is the board?" | The players' colours are "less vivid than before, on the interface and on the pieces" | site/src/styles/tokens.css:103-111, art/figures/lib.py:7 | See R01. The spec now also names the pink, the gold tile, the desert and the beach, which round 1 noted as missing | PASS |
| A11 | Spec amended after the plan | The pirate beside a port and the piece colours have no plan entry. The sea has one | | spec amended after the plan; files taken from the diff | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A09, pieces kept the old vivid colours | `734cfcf20` art/figures/lib.py:7 and site/src/assets/figure-bodies.webp. Measured on the shipped sheet, the most saturated fifth of the `road-rising` cell, before then after: red `#f13d3d` to `#c0383b`, blue `#4072fe` to `#4274e1`, orange `#ff9730` to `#fd8236`, pink `#ff7edd` to `#fc88bc`. The hues now sit within 5 degrees of the tokens. The sheet keeps its size, 1980 x 2378 | PASS |
| R02 | A12, the ADR called a password reset the way to take an account back | `734cfcf20` docs/adr/2026-12-20T1001-archipel-account-email-goes-through-ses.md: "A password reset gives its owner only part of the account back" and "A passkey added before it stays in place and still signs in", which is what the round-1 probe saw | PASS |
| R03 | A13, the ADR said the reset still waits on production access | `734cfcf20`, same file: "AWS granted production access on 2026-12-23", as the backlog file records | PASS |
| R04 | A14, SES backlog marked done too early | `734cfcf20` docs/operator-backlog/ses-production-access-for-archipel.md:2 `status: open`, with "What is left: a password reset asked on production, seen arriving in a mailbox SES never verified." | PASS |
| R05 | D08, no test failed when the refusal stopped being logged | `734cfcf20` api/src/accounts/accounts.controller.test.ts:301. Red probe: with `addWideEventFields(…)` removed from account-email.setup.ts:21, the test now fails, `expected [] to strictly equal [ { …(2) } ]` | PASS |
| R06 | E02, sign-ups at once answered 500 | `734cfcf20` api/src/accounts/accounts.service.ts, `signUpAskingAgainWhenNotWritten`, and the test at accounts.controller.test.ts:209. Red probe: without the second try the test fails with `[500, 500]` in place of `[409, 409]` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 28 changed `.ts` and `.tsx` files of the feature | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP` on the changed files | only prose in test titles, and `expect.any(Number)` in board-work.test.tsx:180 | PASS |
| B03 | Standards checklist: "a definition in a `VOCABULARY.md` … still true" | *Shoreline* read against the code | `sea has no tile, only a hidden tile is drawn on the water.` at VOCABULARY.md, *Shoreline*. A hidden tile counts as land, `isLand: tile.face.kind === 'hidden' \|\| isLandTile(tile)` in board-layout.core.ts, so it lies on sand with foam and shoals round it, not on the water. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: a rule in `INVARIANTS.md` is true and its named test asserts it | the two new rules of api/src/accounts/INVARIANTS.md | both named tests exist and both turn red when the rule is broken (R05, R06) | PASS |
| B05 | Standards checklist, the other `reviewer` bullets | changed source read against them, within the limit stated in Notes | no finding | PASS |
| B06 | One stylesheet, no undeclared property | `bash scripts/check-stylesheet-contents.sh` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed dbb8da160cd56ab84016c6915456fa63c0af9683 --coverage --reporter=verbose` | 0. 34 files, 420 tests, 100% coverage | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed dbb8da160cd56ab84016c6915456fa63c0af9683 --reporter=verbose` | 0. 10 files, 138 tests, `accounts.controller.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh dbb8da160cd56ab84016c6915456fa63c0af9683 apps/archipel` | 0. 450 mutants, score 100 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run typecheck` | 0 | PASS |
| C05 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The sea has no tile, only the mist is drawn as tiles | `it('draws no tile for the sea, but hidden tiles, ships and the pirate on a sea board, …')` at site/src/components/organisms/Board.test.tsx:386; `expect(document.querySelectorAll('[data-tile=sea]')).toHaveLength(0);` and `expect(document.querySelectorAll('[data-tile=hidden]').length).toBeGreaterThan(0);` | PASS |
| D02 | No wave pattern | **structural:** tokens.css:329-336, the one background of the sea is a gradient with no picture | PASS |
| D03 | The coast is slightly irregular, and still | `it('never moves a point further than the bend, nor every point the same way')` in site/src/lib/board/board-shore.utils.test.ts; `expect(Math.max(…)).toBeLessThan(MOST_BEND);` and `expect(moves.some(({ x }) => x > 0) && moves.some(({ x }) => x < 0)).toBe(true);` | PASS |
| D04 | The shore is not drawn again when a piece is placed (plan) | `it('is one search of the ports and one new figure when a piece is placed')` at site/src/components/organisms/board-work.test.tsx:164; `shores: 0` | PASS |
| D05 | A sea hex the pirate may go to is lit | `it('lights the sea the pirate is sent to, with no tile lifted out of the water')` at Board.test.tsx:178; `expect(document.querySelectorAll('[data-tile-mark=possible]')).toHaveLength(1);` | PASS |
| D06 | The chosen sea hex is marked on the water | Same test; `expect(document.querySelectorAll('[data-tile-mark=chosen]')).toHaveLength(1);` and `'[data-tile-mark=chosen] [data-tile]'` has length 0 | PASS |
| D07 | The pirate keeps to one end of a port's hex | `it('stands the pirate off the coast of a port, high in its hex or low when the coast lies below, …')` at site/src/components/organisms/board-figures.core.test.ts:171; `expect(stand.y).toBeCloseTo(tile.centre.y + HEX_RADIUS * (isCoastBelow ? below : -above));` | PASS |
| D08 | The coin, the resource and the rate stay in sight | `it('hides neither the coin, nor the rate, nor the resource of a port the pirate stands before')` in site/src/components/organisms/opened-boards.test.ts; `expect(Math.max(...hidden)).toBeLessThan(…)`. It holds from 20 px a unit up. Below that it allows 6 px, `HIDDEN_PIXELS_ON_THE_TINIEST_BOARD = 6`, where the coin with its rim is 5.7 px wide. So on the board of A08 its title is false and it passes. Fix size: one test, with the answer to A08 | FAIL (non-blocking) |
| D09 | Sign-ups at once for one address: one opens, the others are refused as taken | `it('opens one account when sign-ups for one address arrive at once, …')` at api/src/accounts/accounts.controller.test.ts:209; `expect(refused.map((response) => response.status)).toStrictEqual([409, 409]);` | PASS |
| D10 | A refused reset e-mail is logged | accounts.controller.test.ts:301; `expect(refusals).toStrictEqual([{ 'account.email_kind': 'password-reset', 'account.email_refused': 'MessageRejected' }]);` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `signUp` → `signUpAskingAgainWhenNotWritten` → Better Auth `signUpEmail` (api/src/accounts/accounts.service.ts) | Check-then-write, now with a second try | `CONSTRAINT "auth_user_email_unique" UNIQUE("email")` still holds one account per address, granted by ADR-2026-12-19T1234. The second try runs only on `FAILED_TO_CREATE_USER`, once, and then reads the row that won | PASS |
| E02 | Same write | Concurrent proof | accounts.controller.test.ts:209 fires three sign-ups through `Promise.all` while writes to `auth_user` are held, and asserts two refusals out of three. It does not count the rows. A probe added to it did: one `auth_user`, one `auth_account` | PASS |
| E03 | Module-level state in the changed API files | Per-process state | The only one is `REFUSAL_BY_ACCOUNT_HANDLING_CODE`, a constant table. The diff adds none | PASS |

## Blocking findings

- A08 — with 5 or 6 seats and both expansions, on the smallest board, the pirate covers half to 82 % of the coin on 8 of 44 ports. The spec says the coin stays in sight and gives no exception.

## Non-blocking findings

- B03 — the vocabulary says a hidden tile is drawn on the water, but it is drawn on sand like the land.
- D08 — the test of the pirate beside a port allows 6 px hidden on the smallest board, more than the whole coin, so it cannot see A08.

## Notes

- Which state of the screen gives the 359 x 171 frame? It is listed under `FRAMES_READ_IN_THE_APP.largeCities` in `board-opening.test-utils.ts`, with no name. It was not reproduced in a browser here.
- The shares of A08 count the pirate's pixels that are more than 78 % opaque over the coin without its rim.
- The spec is incomplete on the stone card. `--color-card-ore` went from blue grey to brown, `#9a867b`, and no spec line says so. The commit message does.
- Do two spec rows disagree? "How does the board show what can be touched?" says the chosen spot is lifted and the pirate follows the robber. "How is the sea drawn?" gives the chosen sea hex a ring instead. The code follows the second, which is the newer.
- Is the port coin still readable under the chosen ring? `LitSea` is drawn over the coin with a lamp face at 30 %, where the code before drew the coin again on top. This is for /visual-validation.
- The unique constraint in E01 was observed on the local Postgres. ADR-2026-12-19T1234 lists its enforcement on Aurora DSQL as unverified.
- Limit of B05: the new files, `BoardDrawing.tsx`, `board-figures.core.ts`, `port-placing.core.ts`, `TileFace.tsx` and `accounts.service.ts` were read whole. The other changed files were read through their diff.
- The files `main` brought in were not reviewed here. They came through pull request 559.

## Verdict: FAIL
