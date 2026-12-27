# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: f1f130a1dcdf1b151933d34475c0fe302ead6fe1
- Run at: 2026-12-27T07:42:02Z
- Round: 2
- Reviewed: 004152480f852216dbd888a79c2ca50f4d3d1765
- Touched workspaces: `@borso-app/last-loop-lepin`

This is the round 2 of [`technical-validation-2026-12-27-1300.md`](technical-validation-2026-12-27-1300.md). It reads only `f5756c3a056b56eef80246963b5f00495e5f11e9..HEAD`, three commits and no merge. Every other row of the spec stands in the earlier reports. No commit message dismisses a finding, and D07, which did not block, was fixed too.

2 use cases routed to /visual-validation (the letters of a refusal are whole above the finish prompt; the refusal still leaves every field of « Inscriptions » above « Enregistrer » at 375 x 553 and 667 x 375); out of scope for this report.

In the tables, `LL` is `apps/last-loop-lepin/site/src/components/organisms`, `API` is `apps/last-loop-lepin/api/src` and `EDITIONS` is `apps/last-loop-lepin/site/src/lib/queries/editions.ts`. « Red » means that I put the defect back and the test named went red. Every probe was undone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | O4 | "Nothing else a person sees changes", when a race is finished with the list of editions in the cache | EDITIONS:82-95 | The fix removed `writeTheCurrentEditionDerivedFrom(queryClient, nextList);` for every status, not only for a start. **Case, run in jsdom on both versions:** the list in the cache holds `lepin-2026`, live, and `lepin-2027`, in setup. Finish `lepin-2026`. At the merge base with `main` the current edition becomes `lepin-2027`, `setup`, which is what `selectCurrentEdition` gives the server too. At HEAD it stays `lepin-2026`, `finished`, and the mutation asks for no read. Not blocking: the status shown is true, it is what `main` already shows when the list was never read, and the next opening of a page reads the current edition again. Introduced: this branch. Fix size: one file, such as deriving only when the cached list holds the edition of the mutation | FAIL (non-blocking) |
| A02 | G4, amended | "written smaller past 40 characters, or in any refusal on a short phone" | LL/AdminFailure.tsx:7 | `short:font-display! short:text-[11px]! short:leading-none!` on `regular`, and `text-[11px]!` at every height on `long` | PASS |
| A03 | G19, amended | "names the parts both changed that fit on one line at 375 px, then counts the others […] The first name is never cut" | LL/admin-errors.core.ts:298-309 | `let shown = first;`, then `if (longer.length > LONGEST_LIST_OF_CHANGED_NAMES) break;`. Code unchanged by the fix. The spec now says what it does | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, last year's race shown after « Démarrer » | `14bf2f875` EDITIONS:93-94. The status is written into the list, then into the current edition by its slug, and nothing chooses another edition. The case of A04 now gives `lepin-2027`, `live` | PASS |
| R02 | D05, no test with a list in the cache | `14bf2f875` LL/registration-settings-form.hook.test.tsx:296, `'shows the started race, and not the last one of a list read before it was created'`; `expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: live })`. Red with the derivation back | PASS |

## B. Code cleanliness

`scripts/pre-push-passed.sh f5756c3a056b56eef80246963b5f00495e5f11e9` printed nothing, so I ran the gates below.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" | The changed source files read in full | `TEST_SUBJECT_PREFIX` now lives in `apps/last-loop-lepin/domain/account-limits.core.ts:5`, read by LL/TestSignInForm.tsx:36 and API/\_\_test/test-seed.schema.ts:4 | PASS |
| B02 | Standards checklist, other bullets | The five changed source files read in full | No finding | PASS |
| B03 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` on the changed source files | Only `as const` | PASS |
| B04 | Lint and types | `pnpm exec oxlint apps/last-loop-lepin`, `pnpm --filter @borso-app/last-loop-lepin run typecheck` | Both exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed f5756c3a056b56eef80246963b5f00495e5f11e9 --coverage --reporter=verbose`; 18 files, 360 tests, coverage 100 % | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed f5756c3a056b56eef80246963b5f00495e5f11e9 --reporter=verbose`; 36 files, 429 tests, `test-seed.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` in `api`, `site` and `domain` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G24, the race shows as started once the server says so, with a list in the cache | The test of R02. Red with the derivation back, and red without the write of `onSuccess` | PASS |
| D02 | D3, the finish of a race is optimistic | `'shows the race finished before the server answers'`, LL/registration-settings-form.hook.test.tsx:310; `toMatchObject({ edition: { status: 'finished' } })` before `release()`. Red without the optimistic write | PASS |
| D03 | G19, the first name is never cut | `'never cuts the first name, however long'`, LL/admin-errors.core.test.ts; `` expect(selectShownNames([name, 'Fin'])).toBe(`${name} +1`) `` with a name of 80 letters | PASS |
| D04 | G22, the longest subject of the test sign-in (D07 of the last report) | `'accepts the subject made from the longest address'`, API/\_\_test/test-seed.schema.test.ts:29; `expect(testSignInInputSchema.safeParse({ ...VALID, subject }).success).toBe(true)`. Red with a limit of 255 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state? | `git diff --stat f5756c3a056b56eef80246963b5f00495e5f11e9 HEAD -- *.service.ts *.repository.ts *.controller.ts` prints nothing, and the diff adds no module-level state, only the constant `TEST_SUBJECT_PREFIX` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A01 — After a race is finished with the next edition in the cached list, the page stays on the finished race, where `main` moves to the next edition.

## Notes

- The branch conflicts with `origin/main` in `apps/borsouvertures/site/src/routes/OpeningTrainerPage.turn.test.tsx` (`git merge-tree`), which is why the last push was refused. The merge is still to do, and this report does not cover it.
- `docs/standards/06-data-fetching.md:153-156` says that `onMutate` applies the selection of the current edition on the site. After this fix only the deletion does. Should the standard say so, or should A01 be fixed?
- G4 gives `docs/features/last-loop-lepin/screens-fit/spec/spec.md` as the source of « or in any refusal on a short phone ». Line 93 of that spec only rules on names of more than 40 characters. Should it say the rest?
- The browser suites, `screens-fit` among them, were not run here. They are CI's, and the fix moves the margins of LL/AdminFailure.tsx.

## Verdict: PASS
