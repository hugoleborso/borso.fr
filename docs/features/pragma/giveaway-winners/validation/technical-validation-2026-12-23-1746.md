# Technical validation — The winners of a giveaway stay known, with their emails

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 301eac75ab205272ce748dff3defb6710d911749
- Run at: 2026-12-23T17:50:40+00:00
- Round: 2
- Reviewed: 86dcc9aff1feb6770cd0f7c8479b4a0b298f36f6
- Touched workspaces: @borso-app/pragma, `site/` only

This round reads `301eac75ab205272ce748dff3defb6710d911749..HEAD`, limited to Pragma. The fix is `98eb2d6e9`. It reads the list again on every draw error, changes the error text and rewrites behaviour 8 of the spec.

The range also holds `9330e4c54` and `1b6f52d11` (Skull King) and `a8cc25e89` (Talos). **Their code was not reviewed here**, because this spec does not cover them. Each has a report of its own, ending on PASS: `docs/features/skull-king/screens-fit/validation/technical-validation-2026-12-23-1741.md` and `docs/features/talos/screens-fit/validation/technical-validation-2026-12-23-1745.md`. Their tests were not run in this round.

0 new use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/pragma/site/src/`. `card test` is `components/organisms/ConcertRegistrationsCard.test.tsx`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8 | A draw without an answer says it is not confirmed, near the button | i18n/fr.json:742; components/organisms/ConcertRegistrationsCard.tsx:191 | `"drawFailed": "Tirage non confirmé. Regarde les gagnants avant de réessayer."`, shown by `<p … role="alert">{t(drawErrorKey)}</p>` inside `PinnedControls` | PASS |
| A02 | 8 | The page reads the winners again | lib/queries/concert-draw.queries.ts:35, `onError` | `onError: async (_error, { sessionId }) => { await queryClient.invalidateQueries({ queryKey: concertRegistrationKeys.registrations(sessionId) }); }`, with no condition on the error left | PASS |
| A03 | 8 | The message comes first, the page "then" reads the winners again | lib/queries/concert-draw.queries.ts:35, `onError`: `await queryClient.invalidateQueries(` | Failing case, measured with a throwaway component test. The draw rejects with `TypeError: Failed to fetch` and the `GET` that follows never answers. Two seconds later no alert is on the page and the draw button is still disabled, because the mutation stays pending until the read settles. `lib/api.client.ts` sets no timeout. Not awaiting the read would show the message at once. The message is late, never wrong, and it did show when the `GET` failed at once and when the browser reported itself offline. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| A04 | 6 | A 409 still shows the winners already drawn and says so | components/organisms/ConcertRegistrationsCard.tsx:130 | `if (isDrawAlreadyMade) showWinnersAlone();`, unchanged, and the 409 still goes through the same `invalidateQueries` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A13 | `98eb2d6e9` lib/queries/concert-draw.queries.ts:35, `onError`. The round-1 case is now a test, "tags the winners the server saved when the answer of the draw is lost" (card test:245). Red probe: with the read limited to a 409 again, that test alone fails, "expected null not to be null". The first-draw half of A13 was checked with a throwaway test: the filter "Winners 1" and the tag on Max appear | PASS |

No commit message dismisses a round-1 finding.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `concert-draw.queries.ts` and `ConcertRegistrationsCard.test.tsx` | exit 0, nothing printed | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP` on the same files | One hit, the English words "as it was" in a test title | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | `concert-draw.queries.ts` read in full, against `query-pessimistic-mutation` | No finding. A success still reconciles from the response, and only an error reads again. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 301eac75ab205272ce748dff3defb6710d911749 --coverage --reporter=verbose` | 0, 99 files, 714 tests, the 15 of `ConcertRegistrationsCard.test.tsx` included. The coverage table is empty (0/0), because no gated file changed | PASS |
| C02 | @borso-app/pragma | e2e | - | not run: no api/ or domain/ file changed |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 301eac75ab205272ce748dff3defb6710d911749 apps/pragma` | 0, "no gated file or mutation setup changed", so nothing ran | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: a draw without an answer says it is not confirmed | "tags the winners the server saved when the answer of the draw is lost", card test:245; line 255 `toBe('Draw not confirmed. Look at the winners before trying again.')` | PASS |
| D02 | 8: the page reads the winners again | Same test, lines 258 and 260; `expect(within(rowOf('max@example.com')).queryByText('Winner')).not.toBeNull()` and `expect(within(rowOf('lea@example.com')).queryByText('Winner')).toBeNull()`. Seen red without the fix (R01) | PASS |
| D03 | 8: a draw the server refused changes nothing | "says a failed draw is not confirmed, and leaves the list as it was", card test:263, on a 500; line 274 `expect(listedEmails()).toEqual(['max@example.com'])` and the filter still reads `/^Winners\s*1$/`. On the server, round-1 row D17 holds it for the 409 | PASS |
| D04 | 6: the winners already drawn, after the change to `onError` | "shows the winners another member drew meanwhile, and says the draw was already made", card test:233; line 242 `toEqual(['max@example.com'])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the Pragma diff write to a database or keep state? | `git show --stat 98eb2d6e9` lists one query module, one test and two catalogues under `apps/pragma/site/`. No file under `api/` or `domain/`, and no module-level `let`, `Map` or `Set` is added | PASS |

## Blocking findings

None.

## Non-blocking findings

- A03 — when the read after a lost draw stalls, the page shows no message and keeps the draw button disabled until that read settles.

## Notes

- Is it acceptable that the former winner keeps the tag when the read after a lost draw fails too? Measured: the page then says "Draw not confirmed. Look at the winners before trying again." while Léa, the former winner, is still tagged. The text claims nothing false, and the spec does not name the case.
- The probes ran in jsdom with the retry count of production (0). No browser was used.

## Verdict: PASS
