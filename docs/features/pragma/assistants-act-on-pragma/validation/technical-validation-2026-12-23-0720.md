# Technical validation — assistants act on pragma: what a repeated refresh answers

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none passed for this change
- Branch: claude/festive-knuth-c5cowa
- Base: 018be31c0cec0c58b32e9cbab15f5f0a6e8e8062
- Run at: 2026-12-23T07:35:05Z
- Round: 2
- Reviewed: 98421a27999ac01bd06826f1bdc4b29fd9f60331
- Touched workspaces: `@borso-app/pragma`, docs

This round reads `ad6f4090a26e00a43d2c2146f6203eb5d2b2096d..HEAD`, one commit, `98421a279`. The refresh window goes from 2 to 3 seconds, counted from the rotation moment rounded down to its second. 0 use cases of this diff are routed to `/visual-validation`.

"Library" below is `@better-auth/oauth-provider` 1.7.31, `dist/authorize-J-KKLn2h.mjs`. The probe was a temporary copy of `oauth.controller.test.ts` run against the local Postgres with `Date` held, deleted before this report. It rotated a refresh token at a chosen millisecond of the second, then sent the same request again after a gap.

| Rotation at | Sent again after | Answer | Live grants after |
|---|---|---|---|
| .000 | 2.000 s | 200, `expires_in` 3598 | 1 |
| .000 | 2.999 s | 200, `expires_in` 3598 | 1 |
| .000 | 3.000 s | 200, `expires_in` 3597 | 1 |
| .000 | 3.001 s | 400 `invalid_grant` | 0 |
| .001 | 3.000 s | 400 `invalid_grant` | 0 |
| .500 | 2.000 s | 200, `expires_in` 3598 | 1 |
| .900 | 1.200 s | 200, `expires_in` 3598 | 1 |
| .900 | 2.000 s | 200, `expires_in` 3598 | 1 |
| .900 | 2.101 s | 400 `invalid_grant` | 0 |
| .999 | 2.000 s | 200, `expires_in` 3598 | 1 |
| .999 | 3.000 s | 400 `invalid_grant` | 0 |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Edge cases, spec.md:83 | "The same request sent again within two seconds gets the same tokens" | apps/pragma/api/src/auth/account-handling.adapter.ts:28-29, 73-75 | `REUSE_SECONDS_COVERING_PARALLEL_REFRESHES_OF_ONE_CONNECTOR +` / `SECOND_LOST_WHEN_THE_ROTATION_MOMENT_IS_ROUNDED_DOWN,`, 2 + 1. The probe answers 200 at 2.000 s for rotations at .000, .500, .900 and .999 | PASS |
| A02 | Edge cases, spec.md:83 | "From three seconds on, replaying an old one revokes the whole grant" | library `:1878` and `:2059` | `refreshToken.rotationReplayExpiresAt >= new Date()` keeps the last millisecond in the window. **Failing case:** a refresh rotated at exactly 10.000 s and sent again at exactly 13.000 s answers 200 with the same tokens, where the spec revokes the grant. Observed in the probe. At 13.001 s, or for a rotation at .001, it revokes. One millisecond in a thousand rotations, and no harm follows, so nothing breaks if it ships. Introduced: this branch (the sentence). Fix size: one line in the spec and one in `INVARIANTS.md` ("past three seconds") | FAIL (non-blocking) |
| A03 | Zero-defect, spec.md:176 | `OAuthTokenRefused`: "a refresh the server refuses, which covers an old token replayed from three seconds after its rotation" | apps/pragma/api/src/oauth/oauth.service.ts:44; oauth.core.ts:152 | `const TOKEN_REFUSED_FAILURE = 'OAuthTokenRefused';` / `return refusal === INVALID_GRANT ? 'grant-refused' : 'other';` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02 (blocking): the window could close 1.1 s after the rotation | `98421a279` apps/pragma/api/src/auth/account-handling.adapter.ts:73-75. Round 1's failing case, a rotation at .900 sent again 1.2 s later, now answers 200 and keeps the grant | PASS |
| R02 | D02 (blocking): no test separated the two requests in time | `98421a279` oauth.controller.test.ts:735-754, rotation held at .900 and `vi.setSystemTime(rotatedAt + 1_999);`. Red probe with the added second set to 0: this test fails, the 32 others pass | PASS |
| R03 | D03 (non-blocking): the schema accepted any `expires_in` | `98421a279` oauth.controller.test.ts:752 `expect(sentAgain.expires_in).toBe(3_598);` | PASS |
| R04 | Note: spec line 176 named `OAuthTokenReplay` | `98421a279` spec.md:176 now says `OAuthTokenRefused`, the name the code reports | PASS |
| R05 | Note dismissed in the commit message: "Two racing refreshes still read their first answer with the exact hour: the review ran 60 races and found no case where it says less" | Claim checked with 200 more races on the real clock, started 0 to 49 ms before a second boundary. 86 crossed the boundary. All 200 gave one 200 with `expires_in` 3600 and one 400. A first rotation cannot say less, because library `:2214` answers `expires_in: exp - iat` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/api/src/auth/account-handling.adapter.ts apps/pragma/api/src/oauth/oauth.controller.test.ts` | exit 0, nothing printed | PASS |
| B02 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on both files | two hits, both the word "any" in test titles (lines 427 and 948) | PASS |
| B03 | Standards checklist, 01-naming: "checks that each test named under a rule asserts that rule, because a title can match while the test checks something else" | `INVARIANTS.md` read in full | `From three seconds after its rotation, a rotated token presented again` at apps/pragma/api/src/oauth/INVARIANTS.md:34 is held by "revokes the grant when a token two rotations old is replayed after a thief refreshed twice". That test closes the window by writing the database (`endRefreshReuseWindow()`), so it passes with any window length. The new test at oauth.controller.test.ts:756 asserts the three seconds and is named under no rule. With the added second set to 2, only the new test fails. Introduced: this branch; Fix size: one line (a second `Held by`) | FAIL (non-blocking) |
| B04 | Standards checklist, other bullets | account-handling.adapter.ts read in full | no finding; the new constant's name says why the second is added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed ad6f4090a26e00a43d2c2146f6203eb5d2b2096d --coverage --reporter=verbose` | 0, 4 files, 23 passed, `account-handling.adapter.test.ts` among them, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed ad6f4090a26e00a43d2c2146f6203eb5d2b2096d --reporter=verbose` | 0, 54 files, 603 passed, `oauth.controller.test.ts` among them | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh ad6f4090a26e00a43d2c2146f6203eb5d2b2096d apps/pragma` | 1. Score 96.15 under the threshold of 100, 25 killed, 1 survived: `ArithmeticOperator` at apps/pragma/api/src/auth/account-handling.adapter.ts:74, `+` turned into `-`. The window would be 1 second and no core test notices. The back-e2e test would, but Stryker runs only the core tests. `account-handling.adapter.test.ts`, in "serves the pragma scope, sends assistants to the site consent page, and keeps the token lifetimes", asserts `accessTokenExpiresIn` and `refreshTokenExpiresIn` and not `refreshTokenReuseInterval`. Fix size: one line, `refreshTokenReuseInterval: 3` in that `toMatchObject` | FAIL (blocking) |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` (`find`) | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A refresh token is rotated on every use | `it('rotates the refresh token, and a replay of the old one revokes the grant and is reported')` at apps/pragma/api/src/oauth/oauth.controller.test.ts:692; `expect(rotated.refresh_token).not.toBe(first.refresh_token);` at :703 | PASS |
| D02 | The same request sent again within two seconds gets the same tokens | `it('answers a refresh sent again just under two seconds after its rotation with the same tokens, and keeps the grant')` at :735; `expect(sentAgain.refresh_token).toBe(rotated.refresh_token);` at :750 and `expect(sentAgain.access_token).toBe(rotated.access_token);` at :751 | PASS |
| D03 | `expires_in` is then what is left of the hour | Same test; `expect(sentAgain.expires_in).toBe(3_598);` at :752 | PASS |
| D04 | From three seconds on, replaying an old one revokes the whole grant | `it('revokes the grant when a rotated token comes back three seconds after its rotation')` at :756; `expect((await readJson(replayed, errorSchema)).error).toBe('invalid_grant');` at :767 and `expect(await countGrants()).toBe(0);` at :768. Red probe with the added second set to 2: this test fails, the 32 others pass. The exact millisecond of A02 is not covered | PASS |
| D05 | `OAuthTokenRefused` is reported for a replayed old token | `it('rotates the refresh token, and a replay of the old one revokes the grant and is reported')` at :692; `expect(reportFailure).toHaveBeenCalledWith({ name: 'OAuthTokenRefused', …` at :708-709 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None changed | Does the diff write to a database or keep state? | `git diff ad6f4090a26e00a43d2c2146f6203eb5d2b2096d..HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing, and the adapter gains one numeric constant | PASS |

## Blocking findings

- C03 — The mutation gate fails: no core test asserts the three-second window, so `2 + 1` can become `2 - 1` unnoticed. CI runs the same gate.

## Non-blocking findings

- A02 — A rotation at exactly .000 replayed exactly 3.000 s later still gets the same tokens, where the spec says the grant is revoked from three seconds on.
- B03 — The "from three seconds" invariant names a test that does not measure the three seconds, and the new test that does is named nowhere.

## Notes

- No UNVERIFIABLE row.

## Verdict: FAIL
