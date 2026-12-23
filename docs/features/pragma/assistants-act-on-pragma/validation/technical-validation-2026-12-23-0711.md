# Technical validation — assistants act on pragma: what a repeated refresh answers

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none passed for this change
- Branch: claude/festive-knuth-c5cowa
- Base: 018be31c0cec0c58b32e9cbab15f5f0a6e8e8062
- Run at: 2026-12-23T07:14:26Z
- Round: 1
- Reviewed: ad6f4090a26e00a43d2c2146f6203eb5d2b2096d
- Touched workspaces: `@borso-app/pragma` (one test file), docs

The diff changes one bullet of the spec's *Edge cases* (refresh rotation), one test schema in `oauth.controller.test.ts`, and one line of the friction log. Categories A and D cover the claims of that bullet. The other bullets of the spec have no change in this diff and were not walked again. 0 use cases of this diff are routed to `/visual-validation`.

The probe cited below was a temporary copy of `oauth.controller.test.ts` run against the local Postgres with `Date` controlled. It rotated a refresh token at a chosen millisecond of the second, then sent the same request again after a gap. It was deleted before this report.

| Rotation at | Sent again after | Answer | Live grants after |
|---|---|---|---|
| .000 | 1.5 s | 200, same tokens, `expires_in` 3599 | 1 |
| .000 | 1.9 s | 200, same tokens, `expires_in` 3599 | 1 |
| .500 | 1.4 s | 200, same tokens, `expires_in` 3599 | 1 |
| .500 | 1.6 s | 400 `invalid_grant` | 0 |
| .900 | 0.2 s | 200, same tokens, `expires_in` 3599 | 1 |
| .900 | 1.0 s | 200, same tokens, `expires_in` 3599 | 1 |
| .900 | 1.2 s | 400 `invalid_grant` | 0 |
| .900 | 1.9 s | 400 `invalid_grant` | 0 |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Edge cases, spec.md:83 | "A refresh token is rotated on every use." | apps/pragma/api/src/oauth/oauth.service.ts:150 forwards to `@better-auth/oauth-provider` 1.7.31, `dist/authorize-J-KKLn2h.mjs:1872-1876` | `const rotationUpdate = { revoked: rotatedAt, rotatedAt };` | PASS |
| A02 | Edge cases, spec.md:83 | "The same request sent again within two seconds gets the same tokens" | apps/pragma/api/src/auth/account-handling.adapter.ts:28 sets the interval to `2`; library `authorize-J-KKLn2h.mjs:1878` and `:2059` | The window is `new Date((iat + reuseInterval) * 1e3)`, and `iat` is `Math.floor(Date.now() / 1e3)`. It therefore lasts between one and two seconds, depending on where in the second the rotation fell. **Failing case:** a refresh rotated at 10.900 s and sent again at 12.100 s, 1.2 s later, answers 400 `invalid_grant` and revokes the grant, so the rotated token also answers 400. The spec promises the same tokens. Observed in the probe. Introduced: the sentence by this branch, the behaviour pre-existing. Fix size: one line in the code (an interval of 3 guarantees at least two seconds) or one line in the spec ("within one second"). `apps/pragma/api/src/oauth/INVARIANTS.md:31-36` states the same two seconds and needs the matching change if the spec is the side that moves. | FAIL (blocking) |
| A03 | Edge cases, spec.md:83 | "`expires_in` is then what is left of the hour" | library `authorize-J-KKLn2h.mjs:2112` | `expires_in: Math.max(0, response.expires_at - now)`; the probe read 3599 after a second boundary | PASS |
| A04 | Edge cases, spec.md:83 | "Replaying an old one later revokes the whole grant" | library `authorize-J-KKLn2h.mjs`, refresh handler, branch `if (refreshToken.revoked)` past the interval | `await invalidateRefreshFamily(ctx, client_id, refreshToken.userId);` | PASS |
| A05 | Commit `cefb4db95` | The test accepts the seconds a repeated refresh has left | apps/pragma/api/src/oauth/oauth.controller.test.ts:97-99, 736-739 | `expires_in: z.number().int().positive().max(3_600)`. The probe's 3599 answers are the ones the former `z.literal(3_600)` refused | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/api/src/oauth/oauth.controller.test.ts` | exit 0, nothing printed | PASS |
| B02 | No type assertion beyond `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)'` on the changed test | two hits for `any`, both words in test titles (lines 421 and 924); no assertion | PASS |
| B03 | Standards checklist | `git diff <base>...HEAD --name-status` | no source file outside tests changed, and no `VOCABULARY.md` or `INVARIANTS.md` changed, so no file is in scope | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 018be31c0cec0c58b32e9cbab15f5f0a6e8e8062 --coverage --reporter=verbose` | 0, "No test files found": the only changed code file is a back-e2e test, outside the `core` project. C02 is the run that proves it | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 018be31c0cec0c58b32e9cbab15f5f0a6e8e8062 --reporter=verbose` | 0, `api/src/oauth/oauth.controller.test.ts`, 32 passed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 018be31c0cec0c58b32e9cbab15f5f0a6e8e8062 apps/pragma` | "no gated file or mutation setup changed", nothing ran | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` (`find`) | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A refresh token is rotated on every use | `it('rotates the refresh token, and a replay of the old one revokes the grant and is reported')` at apps/pragma/api/src/oauth/oauth.controller.test.ts:686; `expect(rotated.refresh_token).not.toBe(first.refresh_token);` at :697 | PASS |
| D02 | The same request sent again **within two seconds** gets the same tokens | `it('answers a refresh sent again right after its rotation with the same tokens, and keeps the grant')` at :729 asserts `expect(sentAgain.refresh_token).toBe(rotated.refresh_token);` (:742), but sends the second request at once. No test sets a gap, so none fails on A02's case: rotation at .900, sent again 1.2 s later, 400 instead of the same tokens. Same root as A02 | FAIL (blocking) |
| D03 | `expires_in` is then what is left of the hour | Same test. `expires_in: z.number().int().positive().max(3_600)` (:98) accepts any value from 1 to 3600. An answer of `expires_in: 1` one second after the rotation, or a stored 3600 never counted down, passes. The behaviour itself is right (A03), so nothing broken ships. Fix size: one file, by setting the clock between the two calls and expecting the exact remainder | FAIL (non-blocking) |
| D04 | Replaying an old one later revokes the whole grant | Same test as D01, after `endRefreshReuseWindow()` (:693): `expect((await readJson(afterReplay, errorSchema)).error).toBe('invalid_grant');` (:700) and `expect(await countGrants()).toBe(0);` (:701). A token two rotations old is covered at :708 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None changed | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing | PASS |

## Blocking findings

- A02 — The spec now promises the same tokens for two seconds, but the window can close after just over one: a resend 1.2 s after a rotation at .900 is refused and revokes the member's grant.
- D02 — No test separates the two requests in time, so the two-second promise is unproven. Same root as A02.

## Non-blocking findings

- D03 — The new schema accepts any `expires_in` from 1 to 3600, so the test does not hold the "what is left of the hour" sentence.

## Notes

- Spec line 176 still says `OAuthTokenReplay` fires for "a refresh token used twice" and to alert on the first. The amended bullet makes a second use within the window normal, and the code reports `OAuthTokenRefused` (oauth.service.ts:44), a name line 176 does not carry. Should that line follow the amendment? Pre-existing for the name.
- `answers two racing refreshes…` (oauth.controller.test.ts:745) reads its first 200 answer with the literal-3600 `tokenSchema` (:759). Could that answer be a repeated one that says 3599, and fail the way this branch's test did? 60 races with the clock sped up 40 times gave one 200 with 3600 and one 400 each time, so no failing case was found.

## Verdict: FAIL
