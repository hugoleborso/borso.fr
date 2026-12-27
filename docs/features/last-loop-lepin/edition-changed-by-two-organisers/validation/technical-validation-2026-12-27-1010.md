# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 0a79bb16e6e351899d8e17646efdc9a92551fb9e
- Run at: 2026-12-27T09:57:15Z
- Round: 1
- Reviewed: c5b738fae9192b44e97dfc7ff5cb41a567d96d75
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-0930.md`](./technical-validation-2026-12-27-0930.md), which passed. It reads only `0a79bb16e..c5b738fae`. The rows that revision did not touch stand in the earlier reports. No commit message since then dismisses a finding. The range holds no merge. Its `apps/pragma` files belong to the spec `band-changes-at-the-same-moment` and are not reviewed here.

3 use cases routed to /visual-validation; out of scope for this report.

Paths below are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, the test was run and failed, and the file was restored. The two failing cases were reproduced by a temporary back-e2e test, since deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 12 | Unpaid entries of a deleted edition "read as waiting, with no deadline, on every screen and in every answer" | api/src/registration/seat-handover.service.ts:89 | The read is right: `const seats = selectSeatsToGive(settings, isEditionKept);` (registration-facts.service.ts:84). The handover that follows a refund still counts the seats of the deleted edition: `const actions = selectSweepActions(requests, selectSeatCounts(settings), now);`, then `didExpire(id, now)`. Failing case, reproduced: 2 solo seats, `camille` paid and `louis` holding unpaid. The edition is deleted. 73 hours after the clicks `louis` still reads `waitlisted`. An organiser then sends `POST /api/admin/registrations/<camille>/refunded`, which answers 200 and logs `"handover.seats_expired":1`. `GET /api/me/registration` for `louis` now answers `status: 'expired'`, where the spec wants `waitlisted`. The expiry is written in his row | FAIL (blocking) |
| A02 | Behaviour 12, Decided after the go | A transfer declared once the edition is deleted is refused as "not found" | api/src/registration/registration.service.ts:140 | `const settings = await getEditionSettingsOfExistingEdition(editionSlug);`, before the allocation is read. The race is E01 | PASS |
| A03 | Decided after the go | A paid entry of a deleted edition stays confirmed | domain/seat-allocation.core.ts | `if (isPaid(request)) return { requestId: request.id, status: 'confirmed', rank, deadline: null };` comes before the seats are looked at | PASS |
| A04 | Decided after the go | Seats are counted only while the edition exists, "at the one place that computes a status" | api/src/registration/registration-facts.service.ts:83-85 | Every answer reads `readEditionAllocation`. The handover computes statuses too, at seat-handover.service.ts:74 and :89, without that condition. Same cause as A01, counted there | PASS for the reads; see A01 |
| A05 | Decided after the go | The tab of the organisers reads "Access" in English | site/src/i18n/en.json:382 | `"organisers-tab": "Access"`. French keeps `"Orgas"` | PASS |
| A06 | Decided after the go | The date error sits 6 px closer to the fields below it on a short screen | site/src/components/organisms/EditionEditForm.tsx:180 | `scheduleErrorClassName="short:-mb-1.5"`, joined by `clsx` at EditionFormFields.tsx:108. The creation form does not pass it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: "a rule in an `INVARIANTS.md` [is] still true" | api/src/registration/INVARIANTS.md read in full around the changed rules | `An unpaid entry of a deleted edition is read as waiting, with no seat and no deadline` is false in the case of A01. `A transfer is not declared once its edition is deleted.` (line 167) is false in the case of E01. Fixing those two makes both true. Introduced: this branch; Fix size: none of its own | FAIL (non-blocking) |
| B02 | Standards checklist, 01: "each test named under a rule asserts that rule" | the rules this revision adds or splits | The bound of 30, the draft kept, and the two halves of the refused withdrawal now each name a test that asserts them (finding B01 of the 0930 report) | PASS |
| B03 | Standards checklist, 04: a repository returns rows or counts, a decision is a pure function | `hasEdition`, `selectSeatsToGive` | `return found.length > 0;` in the repository, and `return isEditionKept ? selectSeatCounts(settings) : NO_SEATS;` in the core file | PASS |
| B04 | Standards checklist, other bullets | each changed source file | No other finding | PASS |
| B05 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin` and `pnpm --filter @borso-app/last-loop-lepin run typecheck` | Both exit 0 | PASS |
| B06 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and a search for `as <Type>` on the changed source files and `PaymentPage.test.tsx` | None | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 0a79bb16e6e351899d8e17646efdc9a92551fb9e --coverage --reporter=verbose` | 0 (29 files, 360 tests, coverage 100 %) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 0a79bb16e6e351899d8e17646efdc9a92551fb9e --reporter=verbose` | 0 (35 files, 453 tests) | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7: a refused withdrawal reads "This edition no longer exists.", for the organiser | `says that the edition is gone when a withdrawal is refused`, site/src/components/organisms/RegistrationsPanel.test.tsx:125. `expect(await screen.findByText("Cette édition n'existe plus.")).toBeDefined();`. Red when the panel drops the error of a withdrawal | PASS |
| D02 | 7: the same, for the runner | `says in %s that the edition is gone when the runner withdraws too late`, site/src/routes/PaymentPage.test.tsx:61. `expect(await screen.findByText(message)).toBeDefined();`. Both locales red when the page drops the error | PASS |
| D03 | 12: unpaid entries read as waiting with no deadline, for the organiser and the runner | `shows no seat of a deleted edition, to the organiser or to the runner, at every read`, api/src/registration/admin-registration.controller.test.ts:373. `expect(await readMine(camille.cookie)).toEqual(seatless);`. Red when the seats of a deleted edition are counted | PASS |
| D04 | 12: the same once a payment deadline has passed and another entry is refunded | (none found). The test of D03 stops 2 hours after the click and holds one seat, so nothing can expire. The missing case is the one of A01, and fails today | FAIL (blocking) |
| D05 | 12: a transfer declared after the deletion is refused | `refuses a declared transfer once the edition is deleted, and names the edition`, same file:399. `expect(refusalSchema.parse(await answer.json()).error).toBe('edition-not-found');`. Red when the edition is not required | PASS |
| D06 | 13: the server refuses the 31st station or organiser | `takes 30 $list and refuses the 31st, keeping the 30`, api/src/edition/edition-settings.controller.test.ts:85. `expect(refused.status).toBe(400);`. Each case red when its bound is multiplied by nine | PASS |
| D07 | 13: the form keeps what was typed | `says in $locale why one more is refused among the $list and keeps what was typed, until one is removed`, site/src/components/organisms/field-bounds.test.tsx:211. `).toEqual(Object.values(drafts));`. Red for each list when its draft is emptied on a refusal | PASS |
| D08 | Decided after the go: "Access" fits its tab at 320 px | A browser shows it | routed to /visual-validation |
| D09 | Decided after the go: the buttons stay in their card at 375 x 553 with both messages | A browser shows it | routed to /visual-validation |
| D10 | 12: "on every screen", as drawn | A browser shows it. The answers the screens read are D03 | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `declareTransferSent` → `didDeclareTransfer` (api/src/registration/registration.service.ts:140-148) | Check-then-write on the edition | The edition is read at line 140 without a lock, and the entry is written at line 148 in a statement of its own: `await didDeclareTransfer(request.id, now);`, whose `WHERE` looks only at the entry. Failing case, reproduced: `camille` sends `POST /api/me/registration/transfer-declared`, and `removeSetupEdition` commits between the read and the write. The answer is 200 with `"status":"waitlisted","paymentStatus":"declared"`, and the row holds `declared`. The spec wants 404 `edition-not-found` and no declaration. A withdrawal and a payment take the edition with `requireEditionWithin` in the transaction of their write, through `settleRequestOfExistingEdition`. No concurrent test covers this write | FAIL (blocking) |
| E02 | `refundRequest` → `handOverFreedSeats` → `settleSeats` (api/src/registration/seat-handover.service.ts:82) | Writes that depend on the edition | `didGiveSeat` holds the edition with `FOR KEY SHARE`. `didExpire`, `didReleaseHolding` and `didDeleteLostClick` do not look at it, so a refund writes an expiry in a deleted edition. The failing case is A01 and is counted there | FAIL (blocking), same defect as A01 |
| E03 | `sweepRegistrations` (api/src/registration/registration-sweep.service.ts:73) | Does the scheduled sweep write in a deleted edition? | `return editions.flatMap((edition) => (edition === null ? [] : [edition]));` leaves a deleted edition out, so it neither expires an entry nor sends a reminder | PASS |
| E04 | `replaceEditionSettings` (api/src/edition/edition-settings.service.ts) | Check-then-write | Unchanged by this revision, which only adds a re-export to the file. Still under `lockEditionWithin` | PASS |
| E05 | Module-level state | Per-process state | The revision adds one module-level value, `const NO_SEATS: SeatCounts = { solo: 0, relay: 0 };`, a constant nothing writes | PASS |

## Blocking findings

- A01 (also D04 and E02) — A refund in a deleted edition expires its other unpaid entries once their 72 hours are over, so they read "expired" and not "waiting". No test covers it.
- E01 — A transfer declared while the edition is being deleted is accepted and recorded, because the edition is read outside the write.

## Non-blocking findings

- B01 — Two rules of `api/src/registration/INVARIANTS.md` are false in the cases of A01 and E01. Fixing those makes them true.

## Notes

- The four non-blocking findings of the 0930 report are fixed: B01 by B02, D07 by D01 and D02, D14 by D06, D15 by D07.
- `joinTeam` still reads the settings with `getEditionSettings`, so a runner can join a relay team of a deleted edition. The spec names no such case, so it is incomplete there. Should it be refused as "not found" too?
- The state E01 leaves is the one a declaration made just before the deletion would leave. What is wrong is the answer, which tells the runner that the declaration was taken in an edition that is gone.
- The races were run on Postgres. Aurora DSQL was not run.

## Verdict: FAIL
