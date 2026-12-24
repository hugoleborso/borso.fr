# Technical validation — The winners of a giveaway stay known, with their emails

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 51cd757d2c8f3b9262f533fff6be066b142dfbc7
- Run at: 2026-12-23T17:45:00+00:00
- Round: 1
- Reviewed: 301eac75ab205272ce748dff3defb6710d911749
- Touched workspaces: @borso-app/pragma

3 use cases routed to /visual-validation; out of scope for this report. Files are taken from the diff.

Path shorthand: `api/` is `apps/pragma/api/src/concert-registrations/`, `site/` is `apps/pragma/site/src/`, `draw test` is `api/concert-registration-draw.service.test.ts`, `card test` is `site/components/organisms/ConcertRegistrationsCard.test.tsx`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data | One nullable column `drawn_at`, no backfill | apps/pragma/api/src/database/migrations/0039_concert_registration_drawn_at.sql; api/concert-registrations.schema.ts:25 | `ADD COLUMN IF NOT EXISTS "drawn_at" timestamp with time zone;` and `timestamp('drawn_at', { withTimezone: true, mode: 'date' })` | PASS |
| A02 | Data | The draw route takes `{ replacesWinners: boolean }` and answers with the list | api/concert-registrations.controller.ts:199 | `zValidator('json', registrationDrawSchema)` … `context.json({ registrations: outcome.registrations })` | PASS |
| A03 | Data | Three sign-ups, or all when fewer | api/concert-registrations.core.ts:132 | `while (winners.length < DRAW_WINNER_COUNT && pool.length > 0)` | PASS |
| A04 | Data | The members' list carries `drawnAt`, no fan-facing answer does | api/concert-registrations.core.ts:117 | `drawnAt: registration.drawnAt?.toISOString() ?? null`, only in `projectRegistrationList`, read by the two gated routes | PASS |
| A05 | 1 | Random pick on the server, saved | api/concert-registrations.controller.ts:209; api/concert-registration-draw.service.ts:41 | `random: Math.random` and `await markDrawnWithin(executor, draw.winnerIds, params.now)` | PASS |
| A06 | 2 | "Gagnant" beside the first name, whole email | site/components/organisms/ConcertRegistrationsCard.tsx:71 | `{hasWon ? (<Badge tone="accent" size="md">{t('sessions.winner')}` then `<EmailAddress address={registration.email} />` | PASS |
| A07 | 3 | Filter with count once there is a winner, search inside it, a draw turns it on | site/components/organisms/registration-search.core.ts; ConcertRegistrationsCard.tsx | `shown: filterRegistrations(isWinnersOnly ? winners : registrations, query)`, `{hasWinners ? (<Chip pressed={isWinnersOnly}`, `onSuccess: showWinnersAlone` | PASS |
| A08 | 4 | The blue line leaves | site/i18n/fr.json; site/routes/concerts/concert-public-page.core.ts | `winnersTitle` and the browser `pickDrawWinners` are deleted, and a grep of `site`, `api` and `domain` finds no other use | PASS |
| A09 | 5 | A second draw asks first, then replaces in one write | ConcertRegistrationsCard.tsx:145; api/concert-registration-draw.service.ts:40 | `if (hasWinners) { setIsRedrawAsked(true); return; }`; `clearDrawWithin` and `markDrawnWithin` run in one `runInOneRegistrationTransaction` | PASS |
| A10 | 6 | 409 without `replacesWinners`, then the page shows the winners and says so | api/concert-registrations.core.ts:155; site/lib/queries/concert-draw.queries.ts | `if (currentWinners.length > 0 && !replacesWinners) return refuse('already-drawn');` and `invalidateQueries` on that error | PASS |
| A11 | 7 | Removing a sign-up removes its win only | api/concert-registrations.repository.ts (`didDeleteRegistrationOfConcert`) | The win is a column of the deleted row, and no draw follows the delete | PASS |
| A12 | 8 | A refused draw says so near the button, list unchanged | ConcertRegistrationsCard.tsx:191 | `<p … role="alert">{t(drawErrorKey)}</p>` inside `PinnedControls`, under the button | PASS |
| A13 | 1, 5 | The page shows the winners that are saved | site/lib/queries/concert-draw.queries.ts, `onError`: `if (!isAlreadyDrawn(error)) return;` | Failing case, measured with a throwaway component test. Léa is the saved winner. The member confirms a second draw, the server saves Max, and the answer is lost (`fetch` rejects with `TypeError: Failed to fetch`). The page says "The draw was not made. Check the connection and try again.", keeps the "Winner" tag on Léa, leaves Max untagged and sends no new `GET`. The member can then write to someone who lost. On a first draw the same loss shows no winner although one is saved. Reading the list again on any error, and a text that does not claim the draw failed when the outcome is unknown, would close it | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts/.tsx files>` | exit 0, no output | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the changed files | Matches are English words in test titles only | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | Changed source files, `VOCABULARY.md` and `INVARIANTS.md` read against the `reviewer` bullets | No finding. Each rule under *Giveaway winner* names a test that asserts it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 51cd757d2c8f3b9262f533fff6be066b142dfbc7 --coverage --reporter=verbose` | 0, 112 files, 809 tests, 100 % coverage | PASS |
| C02 | @borso-app/pragma | The six core test files of the feature, run by name with `--reporter=verbose` | 0, 60 tests: `ConcertRegistrationsCard`, `registration-search.core`, `draw-refusal.core`, `concert-registrations.core`, `concert-registrations.schema`, `concert-public-page.core` | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 51cd757d2c8f3b9262f533fff6be066b142dfbc7 --reporter=verbose` | 0, 58 files, 640 tests, the 14 of `concert-registration-draw.service.test.ts` included | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh 51cd757d2c8f3b9262f533fff6be066b142dfbc7 apps/pragma` | 0, 172 killed, 3 timed out, 0 survived | PASS |
| C05 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Data: three sign-ups drawn, the list answered | "saves three winners with their emails, and answers the list a later read gives", draw test:138; `expect(winners).toHaveLength(3)` :148 | PASS |
| D02 | Data: all of them when fewer than three | "draws everyone when fewer than three signed up, and nobody on an empty concert", draw test:175; `toHaveLength(2)` | PASS |
| D03 | Data: body holds `replacesWinners` | "takes a draw that says whether it replaces the winners, and nothing vaguer", api/concert-registrations.schema.test.ts; `safeParse({}).success).toBe(false)` | PASS |
| D04 | Data: no fan-facing answer carries it | "tells no fan and no visitor that a draw was made", draw test:324; `not.toMatch(/drawn\|winner/i)` :352 | PASS |
| D05 | Data: members only | api/concert-registrations.controller.test.ts:224, the draw is in `gatedResponses`; `expect(response.status).toBe(UNAUTHORISED)` | PASS |
| D06 | 1: picked at random on the server | "draws the sign-ups the random numbers name…", draw test:155; `toStrictEqual(['Ana', 'Bea', 'Cleo'])`. **structural:** `random: Math.random`, controller:209 | PASS |
| D07 | 1: a reload or another member shows the same winners | draw test:138; `expect(await listRegistrations(member, sessionId)).toStrictEqual(registrations)` :152 | PASS |
| D08 | 2: tag beside the first name | "tags the winners a page opens on, beside their name, with their whole address", card test:148; `within(rowOf('lea@example.com')).getByText('Winner')` | PASS |
| D09 | 2: the email shows whole on a phone | routed to /visual-validation | routed to `/visual-validation` |
| D10 | 3: filter with its count, only once there is a winner | card test:157, `queryByRole('button', { name: /^Winners/ })).toBeNull()`; card test:163, `name: /^Winners\s*2$/` | PASS |
| D11 | 3: on, winners alone, search inside them | "filters the list on the winners, searches inside them, and shows everyone again", card test:163; `toEqual(['zoe@example.com'])` | PASS |
| D12 | 3: a draw turns it on | "draws on the server without asking, then shows the winners alone…", card test:182; `aria-pressed` is `'true'` :187 | PASS |
| D13 | 3: the three emails on the screen at once | routed to /visual-validation | routed to `/visual-validation` |
| D14 | 4: the blue line leaves | card test:148; `expect(screen.queryByRole('status')).toBeNull()` :154 | PASS |
| D15 | 5: a second draw asks, and cancel sends nothing | "asks before a second draw…", card test:195; `expect(await sentDraws(stub)).toEqual([])` | PASS |
| D16 | 5: confirmed, the new three replace the old | card test:195, `toEqual([{ replacesWinners: true }])`; "replaces the three winners when asked to…", draw test:201, `expect(await countStoredWinners()).toBe(3)` :215 | PASS |
| D17 | 6: 409 and nothing changes | "answers 409 to a draw over the winners…", draw test:188; `toStrictEqual(before)` :198 | PASS |
| D18 | 6: two draws at once keep one | "keeps the draw of one member when two draw at the same moment", draw test:218; `toEqual([200, 409])` :228 | PASS |
| D19 | 6: the page shows the winners already drawn and says so | "shows the winners another member drew meanwhile…", card test:214; `'The draw was already made. Here are the winners.'` | PASS |
| D20 | 7: the win goes, the others stay, nobody is drawn | "takes the win away with the sign-up…", draw test:282; `toStrictEqual(otherWinners)` :293 | PASS |
| D21 | 8: a refused draw says so, list unchanged | "says a failed draw was not made, and leaves the list as it was", card test:237; alert text and `listedEmails()` asserted | PASS |
| D22 | 8: near the button | **structural:** the alert is rendered in the same `PinnedControls` as the button, ConcertRegistrationsCard.tsx:191 | PASS |
| D23 | 9: one scroll at 375 x 667 and 1280 x 720 | routed to /visual-validation | routed to `/visual-validation` |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `drawWinners` → `clearDrawWithin`, `markDrawnWithin` (api/concert-registration-draw.service.ts:32-41) | Check-then-write: `already-drawn` is decided from rows read in the request | Held by a write, not by the read. `didClaimConcertWithin` first runs `UPDATE session SET kind = kind WHERE id = … AND kind = 'concert' RETURNING id` (apps/pragma/api/src/sessions/sessions.repository.ts:123), so draws of one concert write the same row. Postgres makes the second wait and then read the first's winners. DSQL aborts one at commit, and `getDatabase()` retries the whole transaction. Tests at draw test:218, :235 and :250. Red probe: with the claim removed, :218 gives `[200, 200]` and :235 stores 4 winners | PASS |
| E02 | `removeRegistration` → `didDeleteRegistrationOfConcert` during a draw | Can a removal undo or be undone by a draw | One conditional `DELETE … RETURNING`. "keeps every other winner when a sign-up is removed while the draw is being written…", draw test:263 | PASS |
| E03 | Concert deletion during a draw | Can a deleted concert keep winners | The claim finds no row, so 422. "refuses the draw of a concert deleted while the draw was starting…", draw test:296, also red without the claim | PASS |
| E04 | `register` → `insertRegistrationWithin` (existing) | Shape changed to leave out `drawnAt` | `.onConflictDoNothing()` is unchanged and a new sign-up starts with a null, asserted at draw test:293 | PASS |
| E05 | Per-process state | Module-level state added | None in the diff, only constants | PASS |

## Blocking findings

- A13 — when the answer of a draw is lost after the server saved it, the page says the draw was not made and keeps tagging the former winners.

## Non-blocking findings

- None.

## Notes

- A13 needs a connection that drops between the save and the answer. It heals when the list is next read, on a return to the tab or a reload. It is graded blocking because the page states something false about who won, and the feature exists to write to the right people.
- Is it wanted that a draw pressed with the phone offline shows nothing? No mutation sets `networkMode`, so by the library's default (inferred, not measured) the draw waits with its button disabled and is sent on reconnection. The spec does not name the case.
- Method: C01's exit code and totals were read as the run ended. Its log file was later overwritten by another agent sharing the scratchpad, so C02 re-ran the feature's files to name them.

## Verdict: FAIL
