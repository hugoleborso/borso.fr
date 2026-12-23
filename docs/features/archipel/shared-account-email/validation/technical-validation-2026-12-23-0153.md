# Technical validation — Archipel sends its account e-mails through the shared package

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/gracious-hamilton-oxawpy
- Base: 6c7d6de64eb357c4be376ec0bd4b662210543267
- Run at: 2026-12-23T01:55:20Z
- Round: 2
- Reviewed: 3abd5ed45e207cb59d90dcd834709d494353ece3
- Touched workspaces: @borso-app/archipel (one test file)

0 use cases routed to /visual-validation; out of scope for this report.

**Scope.** This round reads `c52168a5b..3abd5ed45`, one commit. It changes `apps/archipel/api/src/accounts/accounts.controller.test.ts`, the round-1 report and the kaizen log. No source file changed, so no category A row is new. Round 1 is [`technical-validation-2026-12-23-0139.md`](technical-validation-2026-12-23-0139.md).

Both missing tests are now there, and each fails when the behaviour it holds is broken. The one blocking row left is the reason the commit gives for dismissing round 1's note on the ADR. The code has no open defect.

## A. Correctness vs spec

No source file changed since the reviewed SHA. Round 1's rows A01 to A09 stand.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D07, a refused e-mail on a reset request | `3abd5ed45` apps/archipel/api/src/accounts/accounts.controller.test.ts:307, `expect(await readEmailDelivery(asked)).toBe('refused')`. Probe: with `askForPasswordReset` answering `sent` for a refusal, the test fails with `expected 'sent' to be 'refused'` (probe reverted) | PASS |
| R02 | D09, the e-mail fields in Archipel's wide event | `3abd5ed45` same file :307 and :320, on `account.email_kind`, `account.email_refused` and `account.email_message_id`. Probe: with the `addWideEventFields(...)` call deleted from account-email.setup.ts, both tests fail (probe reverted) | PASS |
| R03 | Note on `docs/adr/2026-12-20T1001-archipel-account-email-goes-through-ses.md:99`, dismissed by the message of `3abd5ed45` | The reason given is "that list says where the code stood when the ADR was written". It is false for the file in question. `git log --all --full-history -- "*accounts/account-email.adapter.ts"` finds no commit that ever held it. The tree of `bf10040b4`, which added the ADR, has no file under `apps/archipel/` and no `EmailIdentity` in `infra/shared`. The line names planned files, as `docs/features/archipel/core-game/plan/plan.md:186` does | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/archipel/api/src/accounts/accounts.controller.test.ts` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP` on the same file | only the word "any" in a test title, :162 | PASS |
| B03 | Standards checklist | no changed source file, `VOCABULARY.md` or `INVARIANTS.md` this round | nothing to read | PASS |
| B04 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |

## C. Tests pass

`<reviewed-sha>` is `c52168a5b4e832b8b6d5d9c415cc5faa9da622c1`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `test:e2e --changed <reviewed-sha> --reporter=verbose`; ran `api/src/accounts/accounts.controller.test.ts`, 26 tests, all passed | 0 | PASS |
| C02 | @borso-app/archipel | `test:core --changed <reviewed-sha> --coverage --reporter=verbose` selected no test file, which proves nothing. The only changed code file belongs to the e2e project, run in C01, and no core source moved since round 1's C01 and C03 | 0 | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh` not run: no `.core`, `.utils` or `.adapter` file changed | n/a | PASS |

## D. Test coverage of spec

Only the two rows round 1 failed. Its other rows stand.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D07 | 3: a refused e-mail on a reset request | `says so when the reset e-mail cannot be sent, and records the refusal` accounts.controller.test.ts:307; `expect(await readEmailDelivery(asked)).toBe('refused')` | PASS |
| D09 | 4: Archipel's wide event carries the three fields | the same test, `toContain('"account.email_refused":"MessageRejected"')`; and `records the kind and the message id of the e-mail a sign-up sends` :320, `toContain('"account.email_message_id":"recorded-1"')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Check-then-write, per-process state | `git diff <reviewed-sha>..HEAD` over `apps`, `packages`, `infra` and `scripts` shows one test file, so no write path or state is added | PASS |

## Blocking findings

- R03 — the commit dismisses the ADR note with a false reason: the file named at line 99 never existed. Correct it by pointing that line at the files that exist, or by recording the true reason, that the line lists the files planned when the ADR was written, in a later commit message.

## Non-blocking findings

None.

## Notes

- R03 began as a question in round 1's Notes, not as a FAIL row. It is graded as a dismissed finding because the commit message dismisses it and that message ships in the history. It changes nothing Archipel does.

## Verdict: FAIL
