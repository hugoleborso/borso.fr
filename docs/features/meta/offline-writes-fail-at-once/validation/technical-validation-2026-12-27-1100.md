# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6
- Run at: 2026-12-27T06:55:04Z
- Round: 1
- Reviewed: 741e3b11acd7807529772f3c1146b3b14122e980
- Touched workspaces: `@borso-app/last-loop-lepin`

This is a round 1 on the revision made since [`technical-validation-2026-12-27-1000.md`](technical-validation-2026-12-27-1000.md), a round 1 that passed. The base is its `Reviewed:` line. The revision is one commit, `741e3b11a`, and no merge. It adds G22 and G23 to the spec, and a row to the test of G19. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding of the last report.

2 use cases routed to /visual-validation (the inverted schedule leaves the buttons above the bar at 375 x 553, and the message of a wrong WhatsApp link stays clear of « Enregistrer »); out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms` and `API` is `apps/last-loop-lepin/api/src`. « Red » means that I put the defect back and the test named went red. « Green » means that I put it back and every core test related to the file still passed. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G22 | "A field of the organiser takes no text longer than the server does", in the edition and « Inscriptions » forms | LL/EditionFormFields.tsx:68 and :78; RegistrationSettingsForm.tsx:231 and :242; StationListEditor.tsx:80 | `maximumLength={MAXIMUM_EDITION_SLUG_LENGTH}`, `{MAXIMUM_EDITION_NAME_LENGTH}`, `{MAXIMUM_WERO_HANDLE_LENGTH}`, `{MAXIMUM_URL_LENGTH}`, `{MAXIMUM_STATION_NAME_LENGTH}`. The API reads the same constants of `domain/` | PASS |
| A02 | G22 | The same, in the other forms of the organiser | LL/RunnerAdminPanel.tsx:114-125; LL/PasswordResetForm.tsx:51-80 | Neither form passes a `maximumLength`. **Case 1, run in jsdom:** in « Coureurs », « Ajouter », type a name of 121 letters and a bib, then submit. The field takes the 121 letters, no request leaves and no message shows. It is the defect S16 of the visual report found on the name of an edition. **Case 2, run in jsdom, the payload parsed with the API's own schema:** type a name of 65 letters, inside the limit of 120. The form sends a slug of 65, `createRunnerInputSchema` answers `slug: Too big: expected string to have <=64 characters`, and the organiser is told to try again (`registration.error.generic`). 64 letters are taken. It is the defect this commit fixed for the id of a place. **Case 3, by reading:** a temporary password of 129 letters is typed whole, and `newPasswordSchema` (API/auth/auth.schema.ts:80, at most 128) refuses it as `admin.password-reset.failed` | FAIL (blocking) |
| A03 | G22 | A name the place field takes is one the server takes | LL/station-list.utils.ts:41-47 | `slugifyStationName(name).slice(0, MAXIMUM_STATION_ID_LENGTH)`, and the number of a duplicate is counted inside the 40 | PASS |
| A04 | G22 | "With 30 places or 30 organisers, the button that adds one says that 30 is the most and is off" | LL/StationListEditor.tsx:30 and :100; LL/OrganiserListEditor.tsx:25 and :77 | `const isListFull = stations.length >= MAXIMUM_STATIONS;`, `const isListFull = emails.length >= MAXIMUM_ORGANISERS;`, `disabled={isListFull}`; « {{maximum}} postes au plus », « {{maximum}} organisateurs au plus », and both in English | PASS |
| A05 | G22 | "A merge that ends above 30 marks its tab and turns « Enregistrer » off until one is removed" | LL/registration-settings-form.core.ts:155-156 and :260-261; RegistrationSettingsForm.tsx | `stations: (values) => values.stations.length <= MAXIMUM_STATIONS,`; `organisers: ['organiserEmails'],`; `disabled={invalidFields.size > 0 \|\| isSaving}` | PASS |
| A06 | G23 | "A merged schedule that would end before it starts is said once, under the dates" | LL/EditionEditForm.tsx:69-78; admin-errors.core.ts:204-210 | `return failure.key === scheduleErrorUnderTheDates ? null : failure;`, read after the merged values are held in the form | PASS |

## B. Code cleanliness

`scripts/pre-push-passed.sh 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint`.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" | LL/EditionFormFields.tsx read in full | `const MINIMUM_SLUG_LENGTH = 3;` at LL/EditionFormFields.tsx:15, where the API reads `MINIMUM_EDITION_SLUG_LENGTH` from `domain/edition-limits.core.ts:3`. This commit imports the maximum from that file, two lines above. Introduced: pre-existing; Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist: "each test named under a rule asserts that rule" (B01 of the last report) | `api/src/edition/INVARIANTS.md` against `edition.service.test.ts` | The test now has a row with two parts, `[['displayName', 'track'], …]`. With `conflicts.slice(0, 1)` in `edition.service.ts`, that row goes red | PASS |
| B03 | Standards checklist, other bullets | The twelve changed source files read in full | The limits moved to `domain/`, no longer declared in the schema. No other finding | PASS |
| B04 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on the changed files | Only `as const`, `expect.any(…)` in tests, and prose | PASS |
| B05 | Lint, types, vocabulary | pre-push, and `scripts/check-vocabulary-paths.sh` | `oxlint` and `typecheck-last-loop-lepin` passed on this commit; the script exits 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `test:core`, not run again: `scripts/pre-push-passed.sh 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6` printed `tests-last-loop-lepin` for this commit and range | passed in pre-push | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6 --reporter=verbose`; 36 files, 429 tests | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` in `api`, `site` and `domain` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G22, no text longer than the server takes: edition name, Wero, link, place name | `'takes no text longer than the server does'`, LL/registration-settings-form.hook.test.tsx:401; `expect(screen.getByLabelText(setup.name)).toHaveProperty('maxLength', 120)`, then 80, 500 and 80 | PASS |
| D02 | G22, the same for the slug of a new edition | (none found). Green without `maximumLength={MAXIMUM_EDITION_SLUG_LENGTH}` in LL/EditionFormFields.tsx:68. The schema of the form still refuses a slug of 65, so nothing wrong is sent | FAIL (non-blocking) |
| D03 | G22, a long place name gives an id the server takes | `'keeps the id of a long name within what the server takes, its number included'`, LL/station-list.utils.test.ts:61; `toEqual(['a'.repeat(40), …])`. Red | PASS |
| D04 | G22, "With 30 places […] the button that adds one says that 30 is the most and is off" | `'says how many stations fit, and saves again once one is removed'`, LL/registration-settings-form.hook.test.tsx:377, looks at the button with 31 places, after the merge, and never with 30. **Case:** write `stations.length > MAXIMUM_STATIONS` in LL/StationListEditor.tsx:30. With 30 places the button then adds a 31st, and all 200 related tests stay green | FAIL (blocking) |
| D05 | G22, "or 30 organisers", the same button | (none found). No test names `organisers-full` or its text. **Case:** write `const isListFull = false;` in LL/OrganiserListEditor.tsx:25. With 30 organisers the button then adds a 31st, and all 200 related tests stay green | FAIL (blocking) |
| D06 | G22, a merge above 30 turns « Enregistrer » off | LL/registration-settings-form.hook.test.tsx:377; `expect(screen.getByRole('button', { name: config.save })).toHaveProperty('disabled', true)`. Red. For the organisers, `toEqual(['stations', 'organiserEmails'])` at LL/registration-settings-form.core.test.ts:179 | PASS |
| D07 | G22, "until one is removed" | The same test; `await tap('Retirer S3')`, `await tap(config.save)`, `await untilSent(2)` | PASS |
| D08 | G22, the merge marks its tab | `'marks only the tab that holds the invalid field'`, LL/registration-settings-form.core.test.ts:335; `toEqual(['stations', 'organisers'])`. Red | PASS |
| D09 | G23, the merged schedule is said once, under the dates | `'says once, under the dates, that the merged schedule would end before it starts'`, LL/registration-settings-form.hook.test.tsx:275; `(await screen.findByRole('alert')).textContent`, which refuses two alerts. Red. Also `'leaves out only what already stands under the dates'`, LL/admin-errors.core.test.ts:242 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No write path changed | Does the revision write to a database or keep state? | `git diff --name-only 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6 HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The only API source file changed, `edition-settings.schema.ts`, moves five constants to `domain/` and adds no module-level state. The limit of 30 is still decided on the server, on the merge made under `lockEdition` (`domain/edition-merge.core.ts`, test `'refuses the list that two additions together push past thirty'`) | PASS |

## Blocking findings

- A02 — The forms that add a runner and set a temporary password take a text the server refuses. A runner's name of 121 letters does nothing and says nothing, and one of 65 to 120 letters is refused with « Réessaie ».
- D04 — No test looks at the button that adds a place with exactly 30 places.
- D05 — No test looks at the button that adds an organiser when the list is full.

## Non-blocking findings

- B01 — The site writes the minimum length of an edition's slug again, in place of the constant of `domain/`.
- D02 — No test holds the maximum length of the slug field.

## Notes

- A02 reads « a field of the organiser » as every text field on the page of the organisers. If only the edition and « Inscriptions » were meant, should G22 name them?
- The IBAN field takes more than the 44 characters `IBAN_PATTERN` allows. The form says at once that the IBAN is wrong and turns « Enregistrer » off, so nothing is refused by the server. Is that enough for G22?
- `API/passage/passage.schema.ts` still declares its own `MAXIMUM_STATION_ID_LENGTH = 40`, now that `domain/registration-limits.core.ts` exports one. The revision did not touch that file. Should it read the shared one?

## Verdict: FAIL
