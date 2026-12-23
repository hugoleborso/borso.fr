# Technical validation — A runner resets a forgotten Last Loop Lépin password by e-mail

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/gracious-hamilton-oxawpy
- Base: 7b897ff82dc4000438ca2b4bdfdb1fd716ae521a
- Run at: 2026-12-23T01:31:37Z
- Round: 1
- Reviewed: 7d43554d3037f5ee56f257e8bc5af7b5a602c396
- Touched workspaces: @borso-app/last-loop-lepin

The base is a commit of this same branch, so the diff is one commit, `7d43554d3`, which changes one source file and two test files of the site. Only the spec claims that code decides are walked: behaviour 5 and *Defect fixed on the way*. Every other behaviour was in the base already and is **not** re-validated here; [`technical-validation-2026-12-23-0048.md`](technical-validation-2026-12-23-0048.md) and [`technical-validation-2026-12-23-0121.md`](technical-validation-2026-12-23-0121.md) hold them. 0 use cases routed to /visual-validation; out of scope for this report.

Paths starting with `api/` or `site/` are under `apps/last-loop-lepin/`. Probes were a temporary test file over the real `auth.ts` and `registration.queries.ts` with a fake API client, deleted since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Defect fixed on the way, 1st bullet | "After a sign-out, `/compte` shows the sign-in form alone", a late account read included | site/src/lib/queries/auth.ts:21-33 | `await queryClient.cancelQueries({ queryKey: authKeys.signedInAccount() }); queryClient.setQueryData<CachedSignedInAccount>(authKeys.signedInAccount(), { account });`, called by `forgetTheSignedInAccount`, which `useSignOut` awaits. Closes A05 of the 0121 report | PASS |
| A02 | 5 | Choosing the password signs this browser out, so the form shows even when another account was signed in | site/src/lib/queries/auth.ts, `useNewPassword` | `onSuccess: async () => { await forgetTheSignedInAccount(queryClient); }`. Probed with the account read held across the reset, once as a refetch and once as the very first read: the form shows and `Lou` does not. Both probes fail with the `cancelQueries` line removed | PASS |
| A03 | Defect fixed on the way, 2nd bullet | "The next account to sign in on that page never sees the registration or the profile of the one that left" | site/src/lib/queries/auth.ts:21-27, `writeTheSignedInAccount` as the three sign-ins call it | **Failing case.** Lou has `/compte` open. Lou's session ends without a sign-out in this tab: a password reset on another device (behaviour 11), or a sign-out in another tab. The tab goes to another page and back, `GET /api/auth/me` answers `null`, and the sign-in form shows. Max signs in there within the 5 minutes the cache is kept. The page shows Lou's registration under Max's name until Max's own `GET /api/me/registration` answers. Probed: `SUMMARY "of Lou"` while that answer is held, then `SUMMARY "of Max"`. Only `forgetTheSignedInAccount` drops `everyMine()` and `profile()`, and neither a `null` read nor a sign-in calls it. With the two `removeQueries` lines moved into `writeTheSignedInAccount`, the probe passes and so do all tests of `AccountPage.test.tsx` and `queries/auth.test.ts`. Introduced: pre-existing, the base has the same gap and the earlier reports missed it, but the spec claims it fixed; Fix size: one file and one test | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 3 changed `.ts` and `.tsx` files | exit 0 | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the same files | no match | PASS |
| B03 | Standards checklist, `reviewer` bullets | site/src/lib/queries/auth.ts read in full, against `query-module` and `query-pessimistic-mutation` | no finding. The cached type is derived, `InferResponseType<typeof api.api.auth.me.$get>`, and the sign-ins reconcile from the response | PASS |

## C. Tests pass

`<base>` is 7b897ff82dc4000438ca2b4bdfdb1fd716ae521a.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <base> --coverage --reporter=verbose` (3 files, 21 tests: `AccountPage.test.tsx`, `queries/auth.test.ts`, `App.test.tsx`; coverage counts 0 statements, as no gated file changed) | 0 | PASS |
| C02 | @borso-app/last-loop-lepin, e2e | not run: no `api/` or `domain/` file changed | n/a | PASS |
| C03 | mutation | `scripts/mutate-changed.sh <base> apps/last-loop-lepin`: "no gated file or mutation setup changed" | 0 | PASS |
| C04 | `*.utils.ts` have a sibling test | `find` in apps/last-loop-lepin, none missing | 0 | PASS |

## D. Test coverage of spec

AP is `site/src/routes/AccountPage.test.tsx`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5: the form shows even when another account was signed in | `opens the sign-in form once the password is chosen, even when another account was signed in` AP:185; `expect(screen.queryByText('Lou')).toBeNull()` AP:197 | PASS |
| D02 | Defect: the sign-in form alone after a sign-out | `shows the sign-in form alone after a sign-out, without the registration of the account that left` AP:200; `expect(screen.queryByText('Mon inscription')).toBeNull()` AP:208 | PASS |
| D03 | Defect: the same with an account read in flight | `keeps the sign-in form when an account read before the sign-out answers after it` AP:211; `expect(screen.queryByText('Lou')).toBeNull()` AP:227. It fails with the `cancelQueries` line removed, checked. Closes D06 of the 0121 report | PASS |
| D04 | Defect: the next account never sees the registration or the profile of the one that left | `drops the registrations and the profile of the account that left, and keeps the signed-out clicks` site/src/lib/queries/auth.test.ts:10 covers a sign-out or a reset in this tab. No test signs a second account in after a session that ended elsewhere, the case where the claim is false (A03) | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the diff | Does the diff write to a database or keep server state? | No. `git diff <base>...HEAD --stat` lists no `*.service.ts`, `*.repository.ts`, `*.controller.ts` nor any other file under `api/` | PASS |

## Blocking findings

- A03 — after a session that ended without a sign-out in this tab, the next account to sign in on `/compte` sees the registration of the previous one until its own answer comes.
- D04 — no test covers that case. It closes with A03.

## Non-blocking findings

- None.

## Notes

- A03 needs two accounts on one browser and a session ended elsewhere, so it is narrow. It is blocking because the spec says "never" and one runner's data shows to another. If the operator means the claim for an explicit sign-out only, narrowing that sentence of the spec closes both rows.
- The commit message says the sign-ins also cancel the late read. True when probed: a signed-out read held across a password sign-in no longer undoes it. No committed test would fail if only the sign-ins lost it. The spec does not name this behaviour, so it is no finding.
- The commit message dismisses the note on a sign-out failing in the database right after a reset: "the password is saved, and the new one signs in". Its first half holds by reading: `chooseNewPassword` (auth.controller.ts:94) awaits its committed transaction before `signOutBrowser` (:95). The failure itself was not probed. The runner would still see an error, then an expired link on a retry.

## Verdict: FAIL
