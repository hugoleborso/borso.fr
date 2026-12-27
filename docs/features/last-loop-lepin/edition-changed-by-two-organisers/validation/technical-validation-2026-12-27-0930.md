# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7
- Run at: 2026-12-27T09:08:55Z
- Round: 1
- Reviewed: 0a79bb16e6e351899d8e17646efdc9a92551fb9e
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-0750.md`](./technical-validation-2026-12-27-0750.md), a round 2 that passed. It reads only `ebf4a9c5e..0a79bb16e`, whose one code commit is `0a79bb16e`. The rows that commit did not touch stand in the earlier reports. The previous report left no finding, so none was dismissed. The range holds no merge.

1 use case routed to /visual-validation; out of scope for this report.

Paths below are relative to `apps/last-loop-lepin/`. "Red when" means the line was broken in this worktree, the test was run and failed, and the file was restored. `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 6a | A withdrawal of an entry of a deleted edition is refused as "not found", for the organiser and the runner | api/src/registration/registration-facts.service.ts:227 | `await requireEditionWithin(executor, editionSlug);` then `return settleRequestWithin(executor, requestId, settle);`. `withdrawRequest` serves both routes | PASS |
| A02 | Behaviour 6c | A click on an edition being deleted is refused, signed in or not | api/src/registration/shotgun-request.service.ts:137, :176 | `await requireEditionWithin(executor, input.editionSlug);` is the first statement of each of the two insert transactions | PASS |
| A03 | Behaviour 6d, 12 | A seat of a deleted edition goes to nobody, and the notification leaves after the seat is written | api/src/registration/seat-handover.service.ts:57, :75-78 | `(await isEditionKeptWithin(executor, editionSlug)) &&` `(await didStartHolding(executor, requestId, holdingSince)),`. Then `await pushSeatsWon(listRequestsAmong(requests, seatsWon), now);`, on the written seats only | PASS |
| A04 | Behaviour 12 | A refund is still recorded once the edition is deleted | api/src/registration/registration-facts.service.ts:264-281 | `refundRequest` calls `settleRequestWithin` in its own transaction, without `requireEditionWithin` | PASS |
| A05 | Decided after the go | What needs the edition reads it `FOR KEY SHARE`. A deletion and a settings save read it `FOR UPDATE` | api/src/edition/edition.repository.ts:135-148; edition.service.ts:287; edition-settings.service.ts:53 | `.for('key share');` in `isEditionKeptWithin`, and `await lockEditionWithin(executor, slug);` in the two writers. The AWS page the spec links, read in this run, says DSQL supports both clauses, that they conflict with each other, and that two `KEY SHARE` do not | PASS |
| A06 | Decided after the go | The edition is taken first, then the entry, then the runner | registration-facts.service.ts:226-229; seat-handover.service.ts:62-66 | The edition is read before `findShotgunRequestForUpdate` and before `didStartHolding`. A refund takes the entry then the runner, and gives the seat in a later transaction | PASS |
| A07 | Behaviour 11 | One field: label and value cut after 20 characters. Several: the first label and the number of the others | site/src/lib/stored-values.utils.ts:6, :47-51 | `const MAXIMUM_VALUE_LENGTH = 20;` and `return translate('common.stored-fields', { label, count: others.length });` | PASS |
| A08 | Behaviour 11 | A date or a time is written as its field shows it | site/src/components/organisms/edition-form.core.ts:199; registration-settings-form.core.ts:178; shotgun-card.core.ts:190 | `formatShortMoment(new Date(edition.startsAt), selectPickerLocale(locale))`, with the locale function of the picker itself | PASS |
| A09 | Behaviour 11 | What was typed stays, even when the stored profile is now complete | site/src/routes/ShotgunPage.tsx:84-85 | `if (isProfileToComplete && !hasOpenedProfile) setHasOpenedProfile(true);` `const openedProfile = listWhen(isProfileToComplete \|\| hasOpenedProfile, myProfile);` | PASS |
| A10 | Behaviour 7 | The profile, seat and team forms name a lost session and a lost network | site/src/components/organisms/registration-status.core.ts:179 | `if (error instanceof TypeError) return 'common.no-connection';`, then 401 to `common.session-lost`. `RunnerProfileForm`, `ShotgunForm` and `TeamJoinForm` all call `selectProfileErrorKey` | PASS |
| A11 | Behaviour 7 | A refused withdrawal reads "This edition no longer exists." | site/src/components/organisms/RegistrationsPanel.tsx:71; site/src/routes/PaymentPage.tsx:65 | `setFailure(selectRegistrationActionErrorKey(error));` and `setFailure(selectRegistrationErrorKey(error));`. Both give `registration.error.edition-not-found` | PASS |
| A12 | Behaviour 13 | 30 stations and 30 organisers at most, refused when added, with the draft kept | site/src/components/organisms/station-list.utils.ts:62; registration-settings-form.core.ts:242; api/src/edition/edition-settings.schema.ts:65, :80 | `if (stations.length >= MAXIMUM_STATIONS) return null;`. The draft is emptied only inside `for (const added of listPresent(next))`. The API reads the same constants | PASS |
| A13 | Decided after the go | No name, slug, licence, Wero handle or WhatsApp link can be typed past its bound | site/src/components/atoms/Input.tsx:52 | `maxLength={maximumLength}`, passed from the `domain/` constants the API schemas read | PASS |
| A14 | Decided after the go | The date error is one sentence, and French reads "Déjà modifié. … Revalide pour remplacer." | site/src/i18n/en.json, fr.json | `"ends-before-start": "The end must come after the start."` and `"changed-meanwhile": "Déjà modifié. {{values}}. Revalide pour remplacer."` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: "each test named under a rule asserts that rule" | api/src/edition/INVARIANTS.md and api/src/registration/INVARIANTS.md | `An edition holds 30 stations and 30 organisers at most, and the form says so when one more is added.` at api/src/edition/INVARIANTS.md:68. The named test asserts the form only, so the bound of the edition itself is held by no test (see D14). In the registration file, `A withdrawal is refused while or after its edition is deleted` names only the "once deleted" test. The "while" half is asserted by `refuses a withdrawal while its edition is being deleted, and gives the seat to nobody`, which it does not name. Introduced: this branch; Fix size: one file each | FAIL (non-blocking) |
| B02 | Standards checklist, 02: a site limit does not restate an API one | the moved bounds | `MAXIMUM_STATIONS`, `MAXIMUM_ORGANISERS`, `MAXIMUM_STATION_NAME_LENGTH`, `MAXIMUM_WERO_HANDLE_LENGTH` and `MAXIMUM_URL_LENGTH` have one definition, in domain/registration-limits.core.ts:20-24 | PASS |
| B03 | Standards checklist, 04 and 11: a multi-table write is one transaction owned by the service | the changed services | `runInOneTransaction` wraps each one. The repository functions take the executor | PASS |
| B04 | Standards checklist, 05: no needless text, and a sentence only for what the screen cannot show | the two catalogues | The new texts are refusals. Two older ones got shorter. `check-copy-length.ts` prints "no new text is too long" | PASS |
| B05 | Standards checklist, other bullets | each changed source file | No other finding | PASS |
| B06 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin` and `pnpm --filter @borso-app/last-loop-lepin run typecheck` | Both exit 0 | PASS |
| B07 | No type assertion beyond `as const` and `as unknown`, no `any` | the added lines of the diff | None. `grep -nw any` on the registration slice, `ShotgunPage` and `stored-values` finds only two test titles | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7 --coverage --reporter=verbose` | 0 (756 tests, coverage 100 %) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7 --reporter=verbose` | 0 (36 files, 456 tests) | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6a: withdrawal after the deletion, by either person | `refuses a withdrawal %s asks for once the edition is deleted, keeps the entry and gives its seat to nobody`, api/src/registration/admin-registration.controller.test.ts:312. `expect(withdrawn.status).toBe(404);`, `expect(await listEditionRequests(REGISTRATION_EDITION)).toEqual(before);`. Red when the edition is not required | PASS |
| D02 | 6a: withdrawal at the same moment | `refuses a withdrawal while its edition is being deleted, and gives the seat to nobody`, same file:336. `expect(readSentNotifications(send)).toEqual([]);`. Red when the edition is not required | PASS |
| D03 | 6c: a click during the deletion, signed in or not | `refuses a %s click while its edition is being deleted, and records nothing`, api/src/registration/registration.controller.test.ts:120. `expect(await listEditionRequests(REGISTRATION_EDITION)).toEqual([]);`. Both cases red when the edition is not required | PASS |
| D04 | 6d: a freed seat during the deletion | `gives a freed seat to nobody while its edition is being deleted`, admin-registration.controller.test.ts:372. `expect(readSentNotifications(send)).toEqual([]);`. Red when `didGiveSeat` ignores the edition | PASS |
| D05 | 12: clicks never wait on each other | `answers a click while another click of the edition is still being written`, registration.controller.test.ts:140. `expect(later.recorded).toEqual([expect.objectContaining({ kind: 'solo' })]);`. Red when `key share` becomes `update` | PASS |
| D06 | 12: a refund after the deletion | `records a refund once the edition is deleted, and gives its seat to nobody`, admin-registration.controller.test.ts:354. `expect.objectContaining({ id: louis.requestId, holdingSince: null }),`. Red when `didGiveSeat` ignores the edition | PASS |
| D07 | 7: a refused withdrawal reads "This edition no longer exists." on the screen | The key is held by admin-errors.core.test.ts:107. No test makes a withdrawal fail on a screen, neither in `RegistrationsPanel.test.tsx`, which covers a payment, nor for `PaymentPage`, which has no component test. Failing case: `RegistrationsPanel` changed to drop the error of a withdrawal says nothing to the organiser, and all 1188 core tests stay green. The code is right today | FAIL (non-blocking) |
| D08 | 7: a lost session and a lost network on the three runner forms, with the typed value kept | `says %s in words on the three forms, and keeps what was typed`, site/src/components/organisms/TeamJoinForm.test.tsx:182. `expect(await screen.findByText(message)).toBeDefined();` and the phone still `'0700000000'`. Red when the network case is removed | PASS |
| D09 | 11: one field named with its value cut at 20, several counted | `cuts a value over 20 characters`, `never cuts an emoji in half` and `names the first of several fields and counts the others in %s`, site/src/lib/stored-values.utils.test.ts. `expect(describe(STORED_EDITION_FIELDS.map(({ field }) => field))).toBe(five);` | PASS |
| D10 | 11: the sentence holds in two lines at 375 px in every locale | Wrapping at 50 columns is held by `holds in two lines at 375 pixels in %s, whatever was refused`, same file, red with a cut at 40. The real width of a line belongs to a browser | routed to /visual-validation |
| D11 | 11: dates as their field shows them | `writes the start and the end as their fields do in English`, edition-form.core.test.ts, `value: '01/05/2027, 10:00'`. Same for the opening in registration-settings-form.core.test.ts and the birth date in shotgun-card.core.test.ts | PASS |
| D12 | 11: the profile completed meanwhile on another device | `keeps the refused profile and what was typed once another device completed it`, site/src/routes/ShotgunPage.test.tsx. The licence field still holds `'PPS-B'`. Red without `hasOpenedProfile` | PASS |
| D13 | 13: one more is refused with its sentence, and removing one clears it | `says in $locale why one more is refused among the $list, until one is removed`, site/src/components/organisms/field-bounds.test.tsx. `expect(screen.getByText(sentence)).toBeDefined();` then `expect(screen.queryByText(sentence)).toBeNull();` | PASS |
| D14 | 13: "An edition holds 30 stations and 30 organisers at most" | (none found for the API). Failing case: with the `.max` of either list multiplied by nine in edition-settings.schema.ts, a `PUT …/settings` with 31 stations is accepted, and the core and e2e tests of `api/src/edition` stay green. The code is right today | FAIL (non-blocking) |
| D15 | 13: the form "keeps what was typed" | (none found). The test of D13 types a draft and never reads it back. Failing case: `setDraft(EMPTY_DRAFT)` on a refused station, or `setDraft('')` on a refused organiser, empties the field, and all 1188 core tests stay green. The code is right today | FAIL (non-blocking) |
| D16 | No value typed past its bound | `cannot be typed as the %s`, field-bounds.test.tsx. `expect(screen.getByLabelText<HTMLInputElement>(label).maxLength).toBe(bound);`, for ten fields | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `insertAccountRequestUnderReference` and `insertShotgunRequestOf` (api/src/registration/shotgun-request.service.ts:136, :175) | Check-then-write on the edition | Held by `FOR KEY SHARE` on the edition row in the same transaction, against the `FOR UPDATE` of the deletion. Concurrent test: registration.controller.test.ts:120 | PASS |
| E02 | `withdrawRequest` and `settlePayment` → `settleRequestOfExistingEdition` (registration-facts.service.ts:221) | Check-then-write on the edition | Same two locks. The slug is read before the transaction, and an entry never changes edition. Concurrent tests: admin-registration.controller.test.ts:268 and :336 | PASS |
| E03 | `refundRequest` (registration-facts.service.ts:264) | Check-then-write on the entry | The entry is read by `findShotgunRequestForUpdate` before it is judged. It needs no edition, as the spec decides | PASS |
| E04 | `didGiveSeat` → `didStartHolding` (seat-handover.service.ts:57) | Check-then-write on the edition and on the seat | The edition is held by `FOR KEY SHARE`. The seat is one conditional `UPDATE … WHERE holding_since IS NULL` whose `RETURNING` decides. Concurrent test: admin-registration.controller.test.ts:372 | PASS |
| E05 | `removeSetupEdition` (api/src/edition/edition.service.ts:285) | Rows added while it deletes | `lockEditionWithin` comes first. Without it seven concurrent tests turn red in three files | PASS |
| E06 | `replaceEditionSettings` (api/src/edition/edition-settings.service.ts:51) | Check-then-write | Still `FOR UPDATE`, under its new name `lockEditionWithin`. The seats are handed over after the commit, so the settings lock is never held by a request that waits for a seat | PASS |
| E07 | `createRunner` (api/src/runner/runner.service.ts:65) | Check-then-write on the edition | Now `FOR KEY SHARE`. The slug and the bib keep their own claims. Concurrent test: `refuses a runner added to an edition being deleted, and keeps no runner`, edition.service.test.ts | PASS |
| E08 | Commit conflicts on Aurora DSQL | Is the later transaction run again? | `retryingConflictAborts(async () => await target.begin(...transaction), wait)`, packages/shared/persistence/database/conflict-abort.core.ts:96, reruns the whole transaction, so the edition is read again | PASS |
| E09 | Module-level state | Per-process state | The API lines this revision adds hold no module-level variable | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B01 — Two rules in the `INVARIANTS.md` files name a test that asserts only half of them.
- D07 — No test shows a refused withdrawal on a screen.
- D14 — No test holds the bound of 30 stations and 30 organisers in the API.
- D15 — No test reads back the draft the form keeps when it refuses a 31st station or organiser.

## Notes

- The races were run on Postgres, where the locks wait. On Aurora DSQL the conflict comes at commit instead. That part is read from the AWS page and from the retry code, not run.

## Verdict: PASS
