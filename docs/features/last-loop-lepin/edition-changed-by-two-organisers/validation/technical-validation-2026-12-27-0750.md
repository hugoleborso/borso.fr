# Technical validation — Two organisers change one edition, and neither is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 78c46408ce18a48f908c3ff05b76be2d632ba076
- Run at: 2026-12-27T07:58:50Z
- Round: 2
- Reviewed: ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7
- Touched workspaces: `@borso-app/last-loop-lepin`, `@borso/shared`

Round 2 reads only `git diff 601c79bab8517b6c27546ce69c396d079f1f518e..HEAD`, `601c79bab` being the commit reviewed by [`technical-validation-2026-12-27-0515.md`](./technical-validation-2026-12-27-0515.md). The rows it did not touch stand in the earlier reports. No commit message since then dismisses a finding.

The fix commit `ed4bbb1e8` carries new scope, so categories A and D cover it: the settings form and a payment say the same sentences as the edition form, and a refusal is said when the read that follows fails.

`main` was merged in above the reviewed commit. The feature's files come from `git log --first-parent --no-merges`. `local-schema.setup.ts` and its test came from `main` and are not reviewed. The Pragma files of the diff belong to that app's own spec. Only their import of the moved module was checked, by its typecheck.

0 use cases routed to /visual-validation; out of scope for this report. The screens were checked in jsdom, not in a browser.

Paths below are relative to `apps/last-loop-lepin/`, except those that start with `packages/`. Every probe was reverted, and `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 7 | The settings form says a lost session, a lost network, a gone edition and an unnamed failure in the shared sentences | site/src/components/organisms/RegistrationSettingsForm.tsx:92; admin-errors.core.ts:84 | `setFailure(selectSettingsWriteError(error));` and `if (readStatus(error) === NOT_FOUND_STATUS) return buildMessage('admin.setup.edition-gone');`. The old key `save-failed` is gone from both catalogues and from the code | PASS |
| A02 | Behaviour 7 | A payment says the same sentences | site/src/components/organisms/RegistrationsPanel.tsx:71; admin-errors.core.ts:144 | `return key === 'registration.error.generic' ? fallbackMessage(error).key : key;`. `registration.error.edition-not-found` and `admin.setup.edition-gone` hold the same text in each locale | PASS |
| A03 | Decided after the go | A refusal whose new read fails reads "Changed meanwhile. Submit again to see the new value." | site/src/lib/change-conflict.utils.ts:44; site/src/i18n/en.json:20 | `throw isEndsBeforeStart(refusal) ? refusal : new ChangedMeanwhileUnreadError();`. The edition, settings and profile hooks all go through `readAgainAfterRefusal` | PASS |
| A04 | Decided after the go | A relay price is compared as stored and as a team pays it, and refused when both differ | api/src/edition/edition-settings.core.ts:136-139 | `return listConflictingFields(seen, changed, existing).filter((field) =>` then `conflictingAsPaid.includes(field),`. Only `relayPriceCents` differs between the two readings, so the other settings are judged as before | PASS |
| A05 | Data shapes | The refusal keeps its shape after the move of its module | packages/shared/persistence/database/change-conflict.core.ts:16 | `? { error: CHANGE_CONFLICT, fields: error.fields }`. The site and both APIs now read this one constant | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, the relay price emptied by two organisers | `ed4bbb1e8` api/src/edition/edition-settings.core.ts:127. The test `accepts both changes when two organisers both empty the relay price` replays the reported requests over HTTP and Postgres and gets 200 twice. It turns red when the comparison of round 1 is put back | PASS |
| R02 | A02, the first bib price and the first relay price | `ed4bbb1e8`, same function. The two tests `accepts both changes when one organiser sets the first …` cover each order. The bib-price-first one, which is the reported case, turns red when the comparison of round 1 is put back | PASS |
| R03 | B01, `useReplaceEdition` did not write what it holds | `ed4bbb1e8` site/src/lib/queries/editions.ts:93-107 writes the list, the current edition and the detail, then invalidates. `shows the saved track and name, even when the next read fails` turns red without these writes | PASS |
| R04 | E03, no concurrent test of one profile detail | `ed4bbb1e8` api/src/registration/registration.controller.test.ts:267. It turns red when `.for('update')` is removed at api/src/auth/auth.repository.ts:215 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: a rule in `VOCABULARY.md` and `INVARIANTS.md` is true, and its named test asserts it | the changed entries read against the code and the tests | "A relay price counts as seen or asked for as it is stored, and as a team pays it" matches `listUnseenSettings`. The two new `Held by` tests assert their rule | PASS |
| B02 | Standards checklist, 06: "a pessimistic mutation writes what the response holds, then invalidates the affected key" | `editions.ts` | `queryClient.setQueryData(editionKeys.detail(stored.slug), { edition: stored });` before `invalidateQueries` | PASS |
| B03 | Standards checklist, 02: one home for a shared rule | `CHANGE_CONFLICT` | One definition left, at packages/shared/persistence/database/change-conflict.core.ts:1. It imports nothing from Node, so the site can read it. `check-shared-package-admission.ts` exits 0 | PASS |
| B04 | Lint clean | `pnpm exec oxlint --type-aware apps/last-loop-lepin packages/shared/persistence` | exit 0 | PASS |
| B05 | No type assertion beyond `as const` and `as unknown`, no `any` | the added lines of the diff read in full | none | PASS |
| B06 | Standards checklist, other bullets | the added lines of each changed source file | No finding. `check-copy-length.ts` exits 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 601c79bab8517b6c27546ce69c396d079f1f518e --coverage --reporter=verbose` | 0 (44 files, 625 tests, coverage 100 %) | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 601c79bab8517b6c27546ce69c396d079f1f518e --reporter=verbose` | 0 (37 files, 451 tests) | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 601c79bab8517b6c27546ce69c396d079f1f518e --reporter=verbose` | 0 (3 files, 22 tests, `change-conflict.core.test.ts` and `seen-change.core.test.ts` among them) | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | 0 | PASS |
| C05 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck`, for the moved module only | 0 | PASS |
| C06 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7: the settings form says each failure | `says %s in words, and keeps what was typed`, site/src/components/organisms/RegistrationSettingsForm.test.tsx:127. `expect(await screen.findByText(message)).toBeDefined();`, for a lost session, a lost network, a gone edition and another failure. Red when the form ignores the error | PASS |
| D02 | 7: a payment says each failure | `says %s in words when a payment fails`, site/src/components/organisms/RegistrationsPanel.test.tsx:109. `expect(await screen.findByText(message)).toBeDefined();`, in French. Red when the panel ignores the error | PASS |
| D03 | 11: the page says the refusal when the new value cannot be read | `says %s, not the failure of the read that follows`, site/src/components/organisms/EditionEditForm.test.tsx:180. `expect(await screen.findByText(message)).toBeDefined();` and `expect(readNameField().value).toBe('Mine');`. The settings case is in the test of D01, the profile case is `is said when the profile cannot be read again`, TeamJoinForm.test.tsx:170. All are red when the error of the read is thrown instead | PASS |
| D04 | "Submit again to see the new value" | **structural:** `readAgainAfterRefusal` throws at change-conflict.utils.ts:44, before the form replaces `seen`, so the second press is refused again and rereads. A probe on `AdminPage` confirmed the three presses: unread refusal, then the stored name, then the replacement, with the typed name kept throughout | PASS |
| D05 | 11: the relay price emptied twice, or a first bib price and a first relay price | `accepts both changes when %s`, api/src/edition/edition-settings.controller.test.ts:202. `expect(await changeSettings(cookie, second)).toMatchObject({ status: 200, body: { settings: stored } })` | PASS |
| D06 | 11: a relay price that really moved is still refused | `refuses the second of two changes of one relay price, …`, edition-settings.controller.test.ts:146, and `names a relay price another organiser changed to a different one`, edition-settings.core.test.ts:142. `.toEqual(['relayPriceCents'])` | PASS |
| D07 | 11: one profile detail, both requests under way | `refuses the second of two changes of one detail sent at once, and keeps the first`, registration.controller.test.ts:267. `expect(answers.map(({ status }) => status)).toEqual([200, 409]);`, then the first phone is read back | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `replaceEditionSettings` → `upsertEditionSettingsWithin` (api/src/edition/edition-settings.service.ts:63) | Check-then-write | `requireEditionWithin` still locks the edition row before the settings are read and judged, in the same transaction. The fix changes the comparison only. Concurrent test: `keeps the price of one organiser and the stations of another when the %s` | PASS |
| E02 | `replaceAccountProfile` → `updateAccountProfile` (api/src/auth/auth.service.ts) | Concurrent proof | The row is read with `.for('update')`, auth.repository.ts:215. Concurrent test: registration.controller.test.ts:267, red without the lock | PASS |
| E03 | Module-level state | Per-process state | The API lines this round adds hold no module-level variable | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- The three questions in the Notes of round 1 are answered by the code and the spec: the shared sentences, the refusal kept when the reread fails, and the single home of `CHANGE_CONFLICT`.

## Verdict: PASS
