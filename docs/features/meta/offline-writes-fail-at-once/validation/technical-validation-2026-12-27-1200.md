# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 5e1c2b358bb620ee12ad0024752bdf150fa4e2c6
- Run at: 2026-12-27T07:04:04Z
- Round: 2
- Reviewed: f1f130a1dcdf1b151933d34475c0fe302ead6fe1
- Touched workspaces: `@borso-app/last-loop-lepin`

This round reads `741e3b11acd7807529772f3c1146b3b14122e980..HEAD`, one commit, `f1f130a1d`, and no merge. `741e3b11a` is the `Reviewed:` line of [`technical-validation-2026-12-27-1100.md`](technical-validation-2026-12-27-1100.md). The commit also widens G22 from the fields of the organiser to every text field of Last Loop, and adds the slug of a runner to it. Categories A and D walk that new scope. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding.

0 use cases routed to /visual-validation; out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms`, `API` is `apps/last-loop-lepin/api/src` and `DOM` is `apps/last-loop-lepin/domain`. « Red » means that I put the defect back and the test named went red. Every probe was undone.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, the forms that add a runner and set a temporary password take a text the server refuses | `f1f130a1d` LL/RunnerAdminPanel.tsx:115 `maximumLength={MAXIMUM_RUNNER_NAME_LENGTH}`; LL/PasswordResetForm.tsx:56 and :76 `{MAXIMUM_EMAIL_LENGTH}`, `{MAXIMUM_PASSWORD_LENGTH}`; LL/runner-form.core.ts:50 `.slice(0, MAXIMUM_RUNNER_SLUG_LENGTH)`. The three cases of the row (121 letters, a slug of 65, a password of 129) are closed | PASS |
| R02 | D04, no test looks at the button that adds a place with exactly 30 places | `f1f130a1d` `'offers a 30th station or organiser, and no 31st'`, LL/registration-settings-form.hook.test.tsx:401. Red with `stations.length > MAXIMUM_STATIONS`, and red with a limit of 29 | PASS |
| R03 | D05, no test looks at the button that adds an organiser when the list is full | Same test, `name: '30 organisateurs au plus'` … `'disabled', true`. Red with `isListFull = false`, and red with `emails.length > MAXIMUM_ORGANISERS` | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G22 | "A text field of Last Loop takes no text longer than the server does" | `apps/last-loop-lepin/site/src/components/molecules/FormField.tsx:4-6` | `\| { readonly type?: Exclude<InputKind, 'number'>; readonly maximumLength: number };`. Every field whose text is sent goes through `FormField`. The other text `<input>`s are the searches of `FollowSheet.tsx` and `RunnerList.tsx`, which send nothing | PASS |
| A02 | G22 | Each limit is the one the server applies | LL/PasswordSignInForm.tsx, NewPasswordForm.tsx, PasswordResetLinkForm.tsx, ShotgunForm.tsx, RunnerProfileFields.tsx; API/auth/auth.schema.ts:78-103; API/registration/registration.schema.ts:102-117 | Password 128, email 254, account name 80, team 80, contact 120 and licence 40 come from the constants of `domain/` the schemas read. The two widths written by hand match their patterns, as run: `IBAN_PATTERN` takes 44 characters and refuses 45, `PHONE_PATTERN` takes 25 and refuses 26 | PASS |
| A03 | G22 | The same, in the test sign-in form | LL/TestSignInForm.tsx:32 and :53 | The form sends `` subject: `test-${value.email.toLowerCase()}` `` and API/\_\_test/test-seed.schema.ts:16 takes a subject of 255. **Case, run on the schema:** an address of 253 characters, inside the 254 of the field, gives a subject of 258, refused with `Too big` on `subject`. The form shows only where the test sign-in is open, so no player meets it | FAIL (non-blocking) |
| A04 | G22 | "the slug made from the name of a runner is cut to what the server takes", for a runner an organiser adds | LL/runner-form.core.ts:43-51 | `.slice(0, MAXIMUM_RUNNER_SLUG_LENGTH);`, the constant API/runner/runner.schema.ts:46 reads | PASS |
| A05 | G22 | The same, for a runner whose registration is confirmed | API/runner/runner.core.ts:31-36 | `` index === 0 ? base : `${base}-${index - 1 + FIRST_SLUG_SUFFIX}` `` adds the counter after the cut at 64. **Case, run on Postgres:** in one edition, confirm two runners whose name is the same 63 letters (an account or a team name takes 80). `createConfirmedRunner` stores the second under a slug of 65. `createPunchInputSchema` and `selfPunchInputSchema` then refuse that slug, `Too big: expected string to have <=64 characters`, so neither an organiser nor the runner can punch a loop for him. By reading, the passages, the follows and the « did not finish » use the same `runnerSlugSchema`. `buildStationId` in LL/station-list.utils.ts already counts the number inside the limit. Introduced: pre-existing code, against a sentence this commit adds to the spec. Fix size: one file | FAIL (blocking) |

## B. Code cleanliness

`scripts/pre-push-passed.sh 741e3b11acd7807529772f3c1146b3b14122e980` printed `typecheck-last-loop-lepin knip architecture-externals oxlint tests-last-loop-lepin commitlint`.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" | The changed site files | LL/EditionFormFields.tsx:67 now reads `minimumLength={MINIMUM_EDITION_SLUG_LENGTH}` from `domain/`, which closes B01 of the last report. The new limits are all in `domain/` | PASS |
| B02 | Standards checklist, other bullets | The changed source files, against each `reviewer` bullet | No finding | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | The diff, and `grep -nwE 'any\|as'` on the changed domain and schema files, `FormField.tsx` and `runner-form.core.ts` | Only `as const`; the diff adds no assertion and no `any` | PASS |
| B04 | Lint and types | pre-push | `oxlint` and `typecheck-last-loop-lepin` passed on this commit | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `test:core`, not run again: `scripts/pre-push-passed.sh 741e3b11acd7807529772f3c1146b3b14122e980` printed `tests-last-loop-lepin` for this commit and range | passed in pre-push | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 741e3b11acd7807529772f3c1146b3b14122e980 --reporter=verbose`; 37 files, 431 tests, `runner.service.test.ts` and `runner.repository.test.ts` among the related files | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` in `api`, `site` and `domain` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G22, every text field names a limit | **structural:** `readonly maximumLength: number` at `apps/last-loop-lepin/site/src/components/molecules/FormField.tsx:6`. With the line taken out of LL/RunnerAdminPanel.tsx, `tsc` stops with `Property 'maximumLength' is missing`. The type holds that a limit is there, not that it is the right one | PASS |
| D02 | G22, the slug field of an edition (D02 of the last report) | `'takes no text longer than the server does'`, LL/registration-settings-form.hook.test.tsx:424; `expect(screen.getByLabelText(setup.slug)).toHaveProperty('maxLength', 64)`. Red | PASS |
| D03 | G22, the slug of a runner an organiser adds | `'stays within the length the server takes'`, LL/runner-form.core.test.ts:26; `expect(slugifyRunnerName('a'.repeat(120))).toBe('a'.repeat(64))`. Red | PASS |
| D04 | G22, the slug of a confirmed runner whose name is taken | (none found). `'offers the slug of the name, then the same with a counter from 2'`, API/runner/runner.core.test.ts:104, uses « Camille Roux » alone, and `'caps at 64 characters'` at :29 looks at the slug without a counter. **Case:** the one of A05, green today | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No write path changed | Does the revision write to a database or keep state? | `git diff --name-only 741e3b11acd7807529772f3c1146b3b14122e980 HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The two API files changed, `runner.schema.ts` and `passage.schema.ts`, move a constant each to `domain/` and add no module-level state | PASS |

## Blocking findings

- A05 — A confirmed runner whose long name is already taken gets a slug above 64 characters, and the server then refuses his punches.
- D04 — No test looks at the slug with its counter for a long name. It is the test A05 needs.

## Non-blocking findings

- A03 — The test sign-in form takes an address whose subject the server refuses.

## Notes

- `API/runner/runner.core.ts:4` still declares `MAX_SLUG_LENGTH = 64`, now that `DOM/runner-limits.core.ts` exports `MAXIMUM_RUNNER_SLUG_LENGTH`. Should the fix of A05 read the shared one?
- A05 is in a file this commit does not touch. It is raised because the sentence it breaks entered the spec in this commit. If only the form of the organiser was meant, should G22 say so?

## Verdict: FAIL
