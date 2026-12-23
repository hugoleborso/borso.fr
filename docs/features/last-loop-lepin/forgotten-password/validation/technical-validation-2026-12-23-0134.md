# Technical validation — A runner resets a forgotten Last Loop Lépin password by e-mail

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/gracious-hamilton-oxawpy
- Base: 7b897ff82dc4000438ca2b4bdfdb1fd716ae521a
- Run at: 2026-12-23T01:35:46Z
- Round: 2
- Reviewed: 31b88dd8a825c7ebe00a1253eb5826ed2d184744
- Touched workspaces: @borso-app/last-loop-lepin

This round reads only `7d43554d3037f5ee56f257e8bc5af7b5a602c396..HEAD`, one commit, `31b88dd8a`, which changes `auth.ts` and its test. It re-checks the two blocking findings of [`technical-validation-2026-12-23-0129.md`](technical-validation-2026-12-23-0129.md). That report had no non-blocking finding, and the commit message dismisses none. Nothing else of the spec is re-validated here. 0 use cases routed to /visual-validation; out of scope for this report.

Paths starting with `site/` or `api/` are under `apps/last-loop-lepin/`. The probe was a temporary test that rendered the real `AccountPage` over the real query modules, with a fake API client and `RegistrationSummary` replaced by a line of text. It is deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Defect fixed on the way, 1st bullet; behaviour 5 | A sign-out and a reset still leave the sign-in form alone after the refactor | site/src/lib/queries/auth.ts:142, :187 | both call `await writeTheSignedInAccount(queryClient, null);`, which keeps the cancel, the two removals and the write that `forgetTheSignedInAccount` did | PASS |
| A02 | Defect fixed on the way, 2nd bullet | "The next account to sign in on that page never sees the registration or the profile of the one that left" | site/src/lib/queries/auth.ts:25-28 | `queryClient.removeQueries({ queryKey: registrationKeys.everyMine() }); queryClient.removeQueries({ queryKey: registrationKeys.profile() });`, now inside the function the Google sign-in (:68), the password sign-in (:92) and the sign-up (:108) await. Probe in R01 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03 | `31b88dd8a` site/src/lib/queries/auth.ts:26-27. Probed on the page with the case of A03: Lou's registration and profile cached, page left and reopened, account read `null`, Max signs in with a password while his registration is held. No summary shows until his answer, then `SUMMARY of-Max p-Max`. With the two `removeQueries` lines deleted, the same probe shows `SUMMARY of-Lou p-Max` | PASS |
| R02 | D04 | `31b88dd8a` site/src/lib/queries/auth.test.ts:12-14, the case `['the sign-in of another account', MAX]`. It fails with the two `removeQueries` lines deleted, checked | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `auth.ts` and `auth.test.ts` | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the same files | no match | PASS |
| B03 | Standards checklist, `reviewer` bullets | `auth.ts` read in full, against `query-module` and `query-pessimistic-mutation` | no finding on the changed lines | PASS |

## C. Tests pass

`<reviewed-sha>` is 7d43554d3037f5ee56f257e8bc5af7b5a602c396.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <reviewed-sha> --coverage --reporter=verbose` (3 files, 22 tests: `queries/auth.test.ts`, `AccountPage.test.tsx`, `App.test.tsx`; coverage counts 0 statements, as no gated file changed) | 0 | PASS |
| C02 | @borso-app/last-loop-lepin, e2e | not run: no `api/` or `domain/` file changed | n/a | PASS |
| C03 | mutation | `scripts/mutate-changed.sh <reviewed-sha> apps/last-loop-lepin`: "no gated file or mutation setup changed" | 0 | PASS |
| C04 | `*.utils.ts` have a sibling test | `find` in apps/last-loop-lepin, none missing | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Defect: the next account never sees the registration or the profile of the one that left | `drops the registrations and the profile of the previous account at the sign-in of another account, and keeps the signed-out clicks` site/src/lib/queries/auth.test.ts:12; `expect(queryClient.getQueryData(registrationKeys.mine('2026'))).toBeUndefined()` :28 and `expect(queryClient.getQueryData(registrationKeys.profile())).toBeUndefined()` :30 | PASS |
| D02 | Defect: the sign-in form alone after a sign-out | same test, case `a sign-out`, and `shows the sign-in form alone after a sign-out, without the registration of the account that left` site/src/routes/AccountPage.test.tsx:200; `expect(screen.queryByText('Mon inscription')).toBeNull()` :208 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the diff | Does the diff write to a database or keep server state? | No. `git log <reviewed-sha>..HEAD --stat` lists two files under `site/src/lib/queries/`, one report and the kaizen log, nothing under `api/` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- The commit title says "at every sign-in". That holds for the Google sign-in, the password sign-in and the sign-up, not for the test sign-in. `useTestSignIn` (site/src/lib/queries/auth.ts:172) only invalidates the account read, so the same probe through it still shows `SUMMARY of-Lou p-Max`. That form shows only where `ALLOW_TEST_SEED` is `1` (api/src/auth/auth.environment.ts:24), a setting for development and previews. The code is older than this fix and round 1 had read it, so it is no finding. Someone checking this defect on a preview with the test sign-in would still see it.
- The committed test calls `writeTheSignedInAccount` directly. No committed test signs a second account in through the page, so none would fail if one sign-in hook stopped calling that function. The probe covered the password sign-in only. The Google sign-in and the sign-up were checked by reading.

## Verdict: PASS
