# Technical validation — A deleted edition takes no write, and a runner is told what was refused

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 0a79bb16e6e351899d8e17646efdc9a92551fb9e
- Run at: 2026-12-27T11:05:34Z
- Round: 2
- Reviewed: 14c692680f09223512546f1a951fcbab59248c08
- Touched workspaces: `@borso-app/last-loop-lepin`

This is round 2 of [`technical-validation-2026-12-27-1010.md`](./technical-validation-2026-12-27-1010.md), which failed. It reads `c5b738fae..14c692680` and re-checks the two blocking findings. No commit message in that range dismisses a finding.

The range also carries new scope, so categories A, D and E cover it. It holds behaviours 6, 14b, 14c, 15 and 16, a spec rewritten at the merge, and the merge of `main` (`4bf8b5545`). For the files both sides changed, the code was read as `git diff origin/main...HEAD`. What `main` brought unchanged was reviewed on `main` and is not reviewed here. The `apps/pragma` files belong to `band-changes-at-the-same-moment`.

3 use cases routed to /visual-validation; out of scope for this report.

Paths are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, the test was run and failed, and the file was restored. 17 such probes were run, and all 17 turned the named test red.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A start or a new runner that meets a deletion is refused | api/src/runner/runner.service.ts:65; api/src/edition/edition.service.ts, `transitionEditionStatus` | `return await runInKeptEdition(input.editionSlug, async ({ executor }) => {` and `if (!(await didUpdateEditionStatus(slug, status))) throw new EditionNotFoundError(slug);` | PASS |
| A02 | Behaviour 2 | Every write to an entry, a team, a waiver or a claim is refused once the edition is deleted | api/src/registration/shotgun-request.service.ts:134, :172; shotgun-claim.service.ts:175; team.service.ts:60; waiver.service.ts:37; registration.service.ts:149; registration-facts.service.ts:226 | Each goes through `runInKeptEdition`. Every `insert(`, `update(` and `delete(` of the two registration repositories takes a `KeptEdition`, except `recordRefund` | PASS |
| A03 | Behaviour 2b | A refund is recorded, and nothing follows it | api/src/registration/registration-facts.service.ts:282; seat-handover.service.ts:29 | `await recordRefund(executor, before.id, refund);` and, for each write of the handover, `return edition !== null && (await didWrite(edition));` | PASS |
| A04 | Behaviour 3 | A payment is answered as saved when its runner is already gone | api/src/registration/admin-registration.service.ts, `pushBibConfirmed` | `const bib = runner?.bib ?? null;` then `if (bib === null) return;` | PASS |
| A05 | Behaviour 5 | Unpaid entries read as waiting | api/src/registration/registration-facts.service.ts:85 | `const seats = selectSeatsToGive(settings, isEditionKept);`, in the one function every read calls | PASS |
| A06 | Behaviour 6, Decided after the go | A change refused because the edition is gone makes the place be read again, where every refused change passes | site/src/lib/query-client.setup.ts | `void client.invalidateQueries({ queryKey: registrationKeys.everyMine() });`, in the `onError` of the shared `MutationCache`, before `keepLaterChanges`, which stays | PASS |
| A07 | Behaviour 6 | The refusal stays on screen | site/src/routes/PaymentPage.tsx:202 | `<Show when={step === 'waitlisted'}>` around `listPresent(declareFailure)`, because the card that said it has left | PASS |
| A08 | Behaviours 14, 14b | The runner's forms and actions name a lost session and a lost network | site/src/components/organisms/registration-status.core.ts:169 | `if (error instanceof TypeError) return 'self-punch.no-connection';` and `if (error.status === UNAUTHORIZED_STATUS) return 'admin.session-expired';` | PASS |
| A09 | Behaviours 14b, 14c | The admin actions and the save of the settings also name a lost right and a deleted edition | site/src/components/organisms/admin-errors.core.ts:125 | `return error instanceof ApiError ? selectRefusalKey(error.body) : undefined;`. The codes `sign-in-required` and `organiser-required` are the ones api/src/auth/auth.middleware.ts:44-47 sends | PASS |
| A10 | Behaviour 14c | The sentence goes once a setting changes, and the same sentence of another action stays | admin-errors.core.ts:299; registration-settings-form.hook.ts:60 | `return failure?.isSettingsSave === true ? null : failure;`, called in `setField` | PASS |
| A11 | Behaviour 15 | The four pages say that no edition is open, or why a read failed | site/src/components/organisms/MissingPlaceNote.tsx, mounted in PaymentPage.tsx:226, TeamPage.tsx:39, ReceiptPage.tsx:35, ConfirmationPage.tsx:38 | `reads.find(({ data, error }) => data === undefined && error !== null)`, so a second failed read changes nothing | PASS |
| A12 | Behaviour 16 | Two organisers who both empty the relay price agree | api/src/edition/edition-settings.core.ts:125 | `seen.fields.relayPriceCents === null \|\| wanted.fields.relayPriceCents === null` selects the stored price | PASS |
| A13 | Behaviour 17 | The two texts | site/src/i18n/en.json:390 | `"organisers-tab": "Access"`, and `"edition-not-found": "This edition no longer exists."` | PASS |
| A14 | Data shapes | Optional profile fields with `seen`. `slug` leaves `POST /api/admin/runners`, which gains a 404 | api/src/registration/registration.schema.ts; api/src/runner/runner.controller.ts:53 | `seen: seenValuesSchema, }).partial();` and `return context.json({ error: 'edition-not-found' }, 404);` | PASS |
| A15 | Decided after the go | `main`'s merge of two organisers' changes is the only one left | `git diff origin/main...HEAD` | On the edition and its settings, the branch adds to `main` only the kept edition, `selectSeatsToGive` and the emptied relay price. `apps/last-loop-lepin/test` and the migrations equal `main`. knip finds nothing unused | PASS |
| A16 | Whole spec | spec amended after the last report; files taken from the diff | — | The spec was rewritten at the merge. The two-organiser behaviours moved to G14 to G24 of `offline-writes-fail-at-once` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, with D04 and E02: a refund in a deleted edition expires its other unpaid entries | `9ac3ce80f` api/src/registration/seat-handover.service.ts:29. Each expiry, release, lost click and seat now runs under the kept edition. `records a refund and touches no other entry, whatever the handover would do` (deleted-edition.controller.test.ts:201) sets up an overdue entry, a lost click, a waiting runner and a seat to release, 73 hours later. Red, at both moments, when the handover ignores the deletion | PASS |
| R02 | E01: a transfer declared while the edition is being deleted is recorded | `9ac3ce80f` api/src/registration/registration.service.ts:149, `await runInKeptEdition(editionSlug, async (edition) =>`. `refuses 'a declared transfer' and writes nothing` (deleted-edition.controller.test.ts:189) is red, while the edition is being deleted, when the write leaves the transaction | PASS |

The non-blocking B01 of that report followed from these two. Both rules of `api/src/registration/INVARIANTS.md` are now true.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: rules and definitions still true, each named test asserting its rule | The rules and the term the branch adds in `VOCABULARY.md` and in the `INVARIANTS.md` of auth, edition, registration and runner | Each `Held by` names a test that exists and asserts it. "Seen value" now speaks of the profile alone, which matches the merge | PASS |
| B02 | Standards checklist, 04: a multi-table write in one transaction owned by the service; a rule held at write time | The registration services | `KeptEdition` carries its transaction, and only `keepEditionWithin` builds one | PASS |
| B03 | Standards checklist, 06: a pessimistic mutation writes the response, then invalidates | registration.queries.ts, `useReplaceProfile` | `queryClient.setQueryData(registrationKeys.profile(), { profile: stored });` | PASS |
| B04 | Standards checklist, other bullets | The changed source files, as the diff against `main` | No finding | PASS |
| B05 | Lint, types, unused code | `pnpm exec oxlint --type-aware apps/last-loop-lepin packages/shared`, `pnpm --filter @borso-app/last-loop-lepin run typecheck`, `pnpm exec knip` | All exit 0 | PASS |
| B06 | No type assertion beyond `as const` and `as unknown`, no `any` | Read in the diff of the source files against `main` | None added | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed c5b738fae9192b44e97dfc7ff5cb41a567d96d75 --coverage --reporter=verbose` | 0 (91 files, 1310 tests, 100 % of branches, functions and lines) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed c5b738fae9192b44e97dfc7ff5cb41a567d96d75 --reporter=verbose` | 0 (38 files, 461 tests) | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

`pnpm-lock.yaml` changed through the merge, for `apps/archipel` alone, so no run without `--changed` was owed for this app.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a start or a new runner is refused, and nothing is kept | `refuses %s that reaches an edition being deleted, and keeps nothing`, api/src/edition/edition.service.test.ts:260. `expect(await listRunners(slug)).toEqual([]);`. The runner case is red without `FOR KEY SHARE`. The start is held by its conditional `UPDATE` | PASS |
| D02 | 2: nine writes, once deleted and while being deleted | `refuses $write and writes nothing`, api/src/registration/deleted-edition.controller.test.ts:189. `expect(await readRegistrationRows()).toEqual(before);`. All nine are red, while the edition is being deleted, without `FOR KEY SHARE` | PASS |
| D03 | 2b: a refund alone is recorded | R01. `expect(readSentNotifications(push)).toEqual([]);` covers the notification | PASS |
| D04 | 3: the payment is answered as saved | `answers a saved payment when its runner is deleted before the bib is announced`, api/src/registration/admin-registration.controller.test.ts:227. `expect(paid.status).toBe(200);`. Red when a missing runner throws | PASS |
| D05 | 3: no runner is left | `keeps no runner when an edition is deleted while a seat of it is being marked paid`, same file:272. `expect(await listRunners(REGISTRATION_EDITION)).toEqual([]);`. Red without `FOR KEY SHARE` | PASS |
| D06 | 4: clicks never wait on each other | `answers a click while another click of the edition is still being written`, api/src/registration/registration.controller.test.ts:118. `expect(later.recorded).toEqual([expect.objectContaining({ kind: 'solo' })]);`. Red when the lock becomes `FOR UPDATE` | PASS |
| D07 | 5: no seat and no deadline, in every answer | `shows no seat of a deleted edition, to the organiser or to the runner, at every read`, admin-registration.controller.test.ts:289. `expect(await readMine(camille.cookie)).toEqual(seatless);`. Red when those seats are counted | PASS |
| D08 | 5: the same, as drawn on every screen | A browser shows it | routed to /visual-validation |
| D09 | 6: the payment, its deadline and the IBAN leave the page, and the refusal stays | `shows in $locale a place waiting, with no payment to make, once the runner $act on a deleted edition`, site/src/routes/PaymentPage.test.tsx:104. `expect(screen.queryByText(IBAN)).toBeNull();`, then the refusal `toHaveLength(1)`. Four cases red without the second read. Two are red when the page drops the refusal | PASS |
| D10 | 6: only for that refusal | `after a change refused with %s, reads the place again: %s`, site/src/lib/query-client.setup.test.ts:26. `.toBe(isReadAgain);` | PASS |
| D11 | 7: 404 for an edition that never existed | `returns 404 when the edition of the new runner is gone`, api/src/runner/runner.controller.test.ts:116. `expect(refused.status).toBe(404);` | PASS |
| D12 | 8: every accepted name gives a runner, and namesakes get a counter | `accepts every name the form accepts, each under a valid slug of its own`, same file:68. `'dora-2'` ends the expected list | PASS |
| D13 | 9: the form sends what changed, and the server keeps the rest | `sends only the detail its runner filled in`, site/src/components/organisms/RunnerProfileForm.test.tsx:30, and `keeps the profile fields a change does not name`, registration.controller.test.ts:255. `profile: { ...COMPLETE_PROFILE, phone: '+33 6 98 76 54 32' },` | PASS |
| D14 | 10: the second change is refused, then taken once the first is seen | `refuses the second of two changes of one detail, and takes it once its author saw the first`, registration.controller.test.ts:268. `expect(refused.status).toBe(409);` | PASS |
| D15 | 10: the same when both are sent at once | `refuses the second of two changes of one detail sent at once, and keeps the first`, same file:287. `.toEqual([200, 409]);`. Red without the lock on the account | PASS |
| D16 | 11: label, value cut at 20 characters, others counted | `cuts a value over 20 characters` and `names the first of several fields and counts the others in %s`, site/src/lib/stored-values.utils.test.ts:44, :68 | PASS |
| D17 | 11: two lines, by count of characters | `holds in two lines at 375 pixels in %s, whatever was refused`, same file:108. `.filter((sentence) => countLines(sentence) > 2)).toEqual([]);`. It passes with the new parentheses | PASS |
| D18 | 11: two lines, as drawn at 375 px | A browser shows it | routed to /visual-validation |
| D19 | 12: no place is asked for, and what was typed stays | `is said by %s, which asks for no place`, site/src/components/organisms/TeamJoinForm.test.tsx:143. `expect(sent).toEqual(['PUT /api/me/profile', 'GET /api/me/profile']);` | PASS |
| D20 | 12: the new value cannot be read | `is said when the profile cannot be read again`, same file:208 | PASS |
| D21 | 13: the form stays open | `keeps the refused profile and what was typed once another device completed it`, site/src/routes/ShotgunPage.test.tsx:108 | PASS |
| D22 | 14: a lost session and a lost network, on the three forms | `says %s in words on the three forms, and keeps what was typed`, TeamJoinForm.test.tsx:182. `expect(await screen.findByText(message)).toBeDefined();`. Red for each cause when its line is removed | PASS |
| D23 | 14b: the runner's actions | `says beside « Signer » that the waiver was not signed, until the next try`, site/src/offline-writes.test.tsx:877, and the withdrawal at :900. `expect(await readAlert()).toBe(NO_CONNECTION);`. Both red without the cause. The transfer uses the same function, and D09 shows its refusal reaches the page | PASS |
| D24 | 14b: the admin actions | `says that a refund was not marked, until the next try`, site/src/components/organisms/RegistrationsPanel.test.tsx, and `names %s`, admin-errors.core.test.ts:210. The payment and the withdrawal share one handler with the refund (RegistrationsPanel.tsx:78) | PASS |
| D25 | 14c: the four causes | `names %s`, admin-errors.core.test.ts:298. `expect(selectSettingsSaveError(error).key).toBe(key);`. Red when the codes are not read | PASS |
| D26 | 14c: forgotten once a setting changes, and nothing else is | `forgets the refusal of a save, and nothing else`, same file:311. `expect(forgetSettingsSaveFailure(elsewhere)).toBe(elsewhere);`. Red when the sentence alone decides. offline-writes.test.tsx:746 shows it on the page | PASS |
| D27 | 15: no edition, or a failed read | `$page.path says a sentence in $locale when $state`, site/src/routes/missing-place.test.tsx:112. `expect(await screen.findAllByText(select(texts))).toHaveLength(1);`. 40 cases, all red across the two probes that silence the note | PASS |
| D28 | 15: a second read that fails | `$page.path keeps what it says when the $read cannot be read a second time`, same file. `expect(document.body.textContent).toBe(said);` | PASS |
| D29 | 16: both emptied | `takes a relay team price two organisers both emptied`, api/src/edition/edition-settings.core.test.ts:133. `expect(conflicts).toEqual([]);`. Red when the wanted price is not looked at | PASS |
| D30 | 16: emptied over another's change | `refuses to empty a relay team price another organiser changed`, same file:143 | PASS |
| D31 | 17: the sentence of an edition that is gone | `says in %s that the edition is gone when the runner withdraws too late`, PaymentPage.test.tsx:77 | PASS |
| D32 | 17: "Access" fits its tab at 320 px | A browser shows it | routed to /visual-validation |
| D33 | Data shapes: an older page still sends `slug` | `drops the slug an older page still sends, because the server makes it`, api/src/runner/runner.schema.test.ts:49 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `insertAccountRequestUnderReference`, `insertShotgunRequestOf` (shotgun-request.service.ts:134, :172) | Check-then-write on the edition | `FOR KEY SHARE` (edition.repository.ts:166) in the transaction of the write, against the `DELETE` of the edition. The place is held by the key of the participant claims. Concurrent test D02 | PASS |
| E02 | `settleClaim` (shotgun-claim.service.ts:175) | Same | Same lock, then the entry `FOR UPDATE`. Concurrent test D02 | PASS |
| E03 | `takeLowestFreeSlot` (team.service.ts:60) | Same | Same lock. The slot is held by its key. Concurrent test D02 | PASS |
| E04 | `acceptWaiver` (waiver.service.ts:37) | Same | Same lock, and one upsert. Concurrent test D02 | PASS |
| E05 | `declareTransferSent` (registration.service.ts:149) | Same | R02 | PASS |
| E06 | `settleRequestOfExistingEdition`, for a payment and two withdrawals (registration-facts.service.ts:226) | Same | Same lock, then the entry `FOR UPDATE`. Concurrent tests D02 and D05 | PASS |
| E07 | `refundRequest` (registration-facts.service.ts:282) | A write that does not take the edition | Allowed by behaviour 2b. The entry is read `FOR UPDATE` in the same transaction. It takes no edition lock, so it cannot wait in a circle with a deletion, which touches no entry | PASS |
| E08 | `settleSeats`, `didGiveSeat` (seat-handover.service.ts:29) | Decisions taken from rows read earlier | Each write is one conditional `UPDATE` or `DELETE` whose `RETURNING` decides, under the kept edition. Concurrent test R01 | PASS |
| E09 | `createRunner` (runner.service.ts:65) | Edition, slug and bib | Same lock. The slug and the bib are claimed by their keys. `createRunner gives two runners of one name, created at once, two slugs`, runner.service.test.ts:54 | PASS |
| E10 | `replaceAccountProfile` (auth.service.ts:306) | The seen value is compared with a row read earlier | The account is read `FOR UPDATE` in the same transaction. Concurrent test D15 | PASS |
| E11 | `replaceEditionSettings` | Merge over a row read earlier | Unchanged from `main`, under `lockEdition`. The branch changes only the pure comparison of A12 | PASS |
| E12 | `clearEditionRegistrations` (admin-registration.service.ts:201) | Several tables | One transaction under the kept edition. The seed creates the edition first | PASS |
| E13 | Module-level state | Per-process state | The branch adds `KEPT`, a symbol, and `NO_SEATS`, a constant. The two `let` of `database/client.ts` were there | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- `api/src/registration/registration-facts.service.test.ts` still opens with `describe('settleRequestInOneTransaction', …)`, a function this branch renamed in `0a79bb16e`. Round 1 had already read that code, so this is no finding. Should the title follow the rename?
- The races were run on Postgres. Aurora DSQL was not run.
- Mutation testing was not run here, as the session and CI own it.

## Verdict: PASS
