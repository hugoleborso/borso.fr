# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v (name read from its friction log; the brief gave only the SHA)
- Base: 977b49c949e8a018df9de8acc5d606a76846d1a2
- Run at: 2027-01-02T00:33:00+00:00
- Round: 2 (after [`technical-validation-2027-01-01-2357.md`](technical-validation-2027-01-01-2357.md), which failed)
- Reviewed: 8df6a45fc8a93692bef50d0662c201a477bbca29
- Touched workspaces: @borso-app/skull-king

This report covers only `c4230da56da427a329e34524c40f76d2425c0e77..8df6a45fc8a93692bef50d0662c201a477bbca29`. Every other row of the spec stands in the two earlier reports and is left out here. The fix commit carries new scope, the change of a player and the text of a refusal, so categories A and D are walked for those too. 1 use case routed to /visual-validation (the refusal line fits with long names, at each size); out of scope for this report. The screen walk was read, not run. Paths are relative to `apps/skull-king/`.

`D13` to `D16` are the four rows the fix added to *Decided after the go*, in order.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | D13 | Tricks set to the bid also compare the bid and Harry's adjustment; a bid or an adjustment on a made bid also compares the missed mark | api/src/games/game-write.core.ts:42, 134-139 | `const isMadeAfter = !(changes.isMissed ?? stored.isMissed);` then `isMadeAfter ? written.flatMap((cell) => CELLS_A_MADE_BID_LINKS[cell]) : []`; the links are `bid: ['isMissed']`, `bidAdjustment: ['isMissed']`, `isMissed: ['bid', 'bidAdjustment']`, `tricks: ['bid', 'bidAdjustment']` | PASS |
| A02 | D13 | An explicit count and a bid stay independent | api/src/games/game-write.core.ts:134-135 | With `isMissed: true` written or stored, `linked` is `[]`, so only the written cells are compared | PASS |
| A03 | D13 | The site sends what the API now needs with each bid | site/src/lib/count-stepper.core.ts, `selectBidStepEdit` | `return withSeenCells(entry, { bid: stepBid(entry.bid, direction, cardCount) ?? entry.bid });`, which sends the five cells seen. The adjustment and the tricks already went through `withSeenCells` | PASS |
| A04 | D14 | A refusal names the player and what was typed, in both languages | site/src/lib/refused-write.core.ts, site/src/i18n/fr.json:116-120, en.json:116-120 | `"bid-changed": "{{write}} : trop tard"` and `"bid": "{{name}}, annonce {{value}}"`; English `"{{write}}: too late"` and `"{{name}}, bid {{value}}"`. `escapeValue: false` keeps an apostrophe in a name as typed | PASS |
| A05 | D15 | A player change writes only the field changed, with the name, colour and pirate its author saw | site/src/lib/game-edits.core.ts:48, site/src/components/organisms/InviteScreen.tsx:94-96 | `...(next.name === seen.name ? {} : { name: next.name })`, the same for the colour and the pirate, then `seen: { name: seen.name, color: seen.color, avatar: seen.avatar }` | PASS |
| A06 | D15 | Two fields both land; one field changed meanwhile to another value answers 409 `player-changed` | api/src/games/player-write.core.ts:55, api/src/games/games.service.ts:265-267, api/src/helpers/errors/game-error.types.ts:14 | `written.some((field) => isChangedMeanwhile(stored[field], seen[field], changes[field])) ? 'player-changed' : null`, and the update sets `changes` alone. The stored pirate is read by `readStoredAvatar` before it is compared, so a seat that stored none compares with the one shown | PASS |
| A07 | D16 | The refusal of a player change stays until the next tap, on the next screen too | site/src/lib/game-edits.core.ts, `isRefusalKept`; site/src/lib/queries/game.queries.ts:159-164 | `change.kind === 'entry' \|\| change.kind === 'round' \|\| change.kind === 'player'`, kept in the query cache that each screen reads with `useWriteRefusal` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04 (also R03), a bid and tricks set to the bid, corrected at once, lose the count entered in silence | `8df6a45fc` api/src/games/game-write.core.ts:134-139. The exact case, round 5 with bid 2 and 3 tricks, now answers 200 then 409 in both orders, and for the adjustment too (e2e run of C02) | PASS |
| R02 | D08, no test sends the made-bid form against a bid change | `8df6a45fc` api/src/games/games.controller.test.ts:930; `expect([landed.status, refused.status]).toEqual([200, 409])` line 947 and `toEqual(kept)` line 949 | PASS |
| R03 | E02, lost update across two cells | `8df6a45fc`, same fix and same test as R01 and R02 | PASS |
| R04 | B01 (non-blocking), a refusal names neither the player nor the value | Fixed by `8df6a45fc`, site/src/lib/refused-write.core.ts and fr.json:116-120 | PASS |

No commit message since the reviewed SHA dismisses a finding. The three notes of round 1 were also taken up: the player change (A05 to A07), the risk row on an old tab (plan.md:71), and `canStartGame` (plan.md:46).

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, `10-testing.md`: "a test name states the behaviour and the condition" | read in full | `it('holds for what a round stores, and not for a phase, a player or a seat', …)` at site/src/lib/game-edits.core.test.ts:259, whose assertion line 267 now expects `true` for the player: `toEqual([true, true, false, true, false])`. The title says the opposite of the test. Introduced: this branch, which changed the assertion and not the title. Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist, every other `reviewer` bullet | the fix's changed source files, `VOCABULARY.md` and `api/src/games/INVARIANTS.md` read against it | No other finding. Each new `Held by` title exists and asserts its rule. `player.changed` holds field names, never a name. `updatePlayer` returns nothing it derived. `player-write.core.ts` has the shape of the blueprint it names, a named refusal or null. No new dependency or disable comment | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the added lines | Only `as const` and `as const satisfies …`; `any` appears in no added code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `scripts/pre-push-passed.sh c4230da56da427a329e34524c40f76d2425c0e77` printed `typecheck-skull-king knip architecture-externals oxlint tests-skull-king commitlint`, so the core run was skipped | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | `pnpm --filter @borso-app/skull-king run test:e2e --changed c4230da56da427a329e34524c40f76d2425c0e77 --reporter=verbose`: 7 files, 126 tests, `games.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | D13: tricks set to the bid against a changed bid or adjustment, both orders, at the same instant | `refuses the second of tricks set to the bid and a change of that bid at the same instant, $first first` at api/src/games/games.controller.test.ts:930; `toBe(code)` line 948 and `toEqual(kept)` line 949, four cases | PASS |
| D02 | D13: a bid or an adjustment once the tricks became the bid | `refuses %o once the tricks its author saw became the bid, and lets it land on an explicit count` at api/src/games/game-write.core.test.ts:312; `toBe('tricks-changed')` | PASS |
| D03 | D13: an explicit count and a bid stay independent | `refuses tricks equal to the bid once $moved changed, and lets an explicit count land` at game-write.core.test.ts:301; `changes: explicit })).toBeNull()`; at the same instant at games.controller.test.ts:878, `toEqual([200, 200])` | PASS |
| D04 | D13: a linked cell not seen is refused | `refuses tricks equal to the bid written without $left seen` at game-write.core.test.ts:336 and `refuses $changes on a made bid written without the missed mark seen` line 346; `toBe('value-out-of-range')` | PASS |
| D05 | D13: one phone's quick taps all land | `takes the quick taps of one phone, each written with what the tap before it left` at games.controller.test.ts:953; `toEqual(taps.map(() => 200))` line 979. What the site sends is held by `writes each quick tap of a correction with what the tap before it left` in site/src/components/organisms/ScoresScreen.test.tsx | PASS |
| D06 | D14: the refusal names the player and the value typed | `names the player and the bid of a refused tap` in site/src/components/organisms/BiddingScreen.test.tsx; `'Hugo, annonce 1 : trop tard'` line 60. Each other kind of write at site/src/lib/refused-write.core.test.ts:39, 43 and 60 | PASS |
| D07 | D14: every code and every key exists in both languages | `carry exactly the same keys` in site/src/i18n/i18n-parity.test.ts; the new lookup keys are in the list of site/src/lib/translation-keys.core.test.ts | PASS |
| D08 | D15: only the field changed is sent, with what its author saw | `writes only %o, beside the fields its author saw` at site/src/lib/game-edits.core.test.ts:247; `toStrictEqual({ ...change, seen })` line 249; on the screen at site/src/routes/RootPage.test.tsx:245 | PASS |
| D09 | D15: two fields of one player at the same instant both land | `keeps two fields of one player changed at the same instant, $first first` at games.controller.test.ts:991; `toMatchObject({ ...SEEN_LEA, ...first, ...second })` line 1004, both orders | PASS |
| D10 | D15: one field given two values, the second is refused | `refuses the second of two changes of one player field at the same instant, $first first` at games.controller.test.ts:1018; `toBe('player-changed')` line 1031 and the first value kept line 1032, both orders for the name, icon, colour and pirate | PASS |
| D11 | D15: a field written without the one seen is refused | `refuses a player field written without the one its author saw` at games.controller.test.ts:596; `toBe(400)` | PASS |
| D12 | D15: the name seen is the one on screen when the typing began | `renames from the name on screen when the typing began, whatever it became meanwhile` at site/src/components/organisms/PirateSheet.test.tsx:81; `toEqual(['Zoé', 'Anne'])` line 90 | PASS |
| D13 | D16: the refusal shows on the next screen | `tells on the bids of a new name refused after the table left the invitation` at RootPage.test.tsx:267; `'Anne → Zoé : trop tard'` line 277 | PASS |
| D14 | D16: the refusal stays behind a later accepted change | `writes only the field changed with what its author saw, and tells of a refusal behind a later change` at RootPage.test.tsx:245; `'Anne, glace : trop tard'` line 264 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `writeEntry` → `upsertRoundEntry` (api/src/games/games.service.ts), linked cells | Check-then-write: the cells seen against the cells stored | `takeGameTurn` runs `bumpGameRevision`, one `UPDATE … RETURNING` on the game row, before the entries are read in the same transaction. A second writer waits, or aborts and runs again whole. Concurrent test at games.controller.test.ts:930, both orders | PASS |
| E02 | `changePlayer` → `updatePlayer` (api/src/games/games.service.ts:265-267) | Check-then-write: the field seen against the seat stored | `listPlayers` is read inside the same `writeGame`, after the same game row update. Concurrent tests at games.controller.test.ts:991 and 1018, both orders | PASS |
| E03 | `updatePlayer` (api/src/games/games.repository.ts) | Lost update across two fields | `.set(changes)` holds the sent fields only; test at games.controller.test.ts:991 | PASS |
| E04 | Per-process state | Module-level state | The grep for module-level `let`, `Map` and `Set` in the changed API files printed nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- B01 — The title of the `isRefusalKept` test says a player change is not kept, and the test asserts that it is.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- E01 and E02 are held by a write every writer makes to the same game row before reading, not by a key or a conditional `UPDATE … WHERE`. Round 1 accepted that form, and no failing case was found.
- When a first tap fails for another reason, such as a server error, a second tap already sent carries a value the API never stored. It should then be refused with « trop tard » though no other phone wrote (read, not run). Its author is told and can tap again. `INVARIANTS.md:54` says "One phone's quick taps never refuse each other". Should it say so only for taps that land?
- While the pirate sheet stays open, it shows its own draft over what another phone changed since (`draft ?? kept`, PirateSheet.tsx, predates the fix). A later change of that field is refused and told, as D15 asks. Should the sheet drop its draft once the write lands?
- plan.md:42 still says the cache keeps the refusal "of a round write". It now keeps that of a player change too.

## Verdict: PASS
