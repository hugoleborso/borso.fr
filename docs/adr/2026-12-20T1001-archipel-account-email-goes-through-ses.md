# ADR-2026-12-20T1001: Archipel's account e-mails go through Amazon SES from archipel.borso.fr, with the identity and DKIM as code in infra/shared

- **Status:** accepted
- **Date:** 2026-12-20
- **Deciders:** hugoleborso
- **Tags:** archipel-core-game, infra, auth, email

## Context

Archipel offers an optional account: anonymous by default, then Google, passkey, or e-mail and password, on Better Auth (`docs/features/archipel/core-game/spec/spec.md`, Q.O.D. "How do players identify?"). An e-mail and password account needs two messages, a verification and a password reset, and so a sender. No app in the repository sends mail today. The apex `borso.fr` publishes `v=spf1 -all`, a null MX, and `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s`, which tell receivers the domain and its subdomains send nothing unaligned (`infra/shared/lib/shared-stack.ts`, `createNoMailRecords`). Amazon SES in `eu-west-3` is in its sandbox with a quota of 200 messages a day and no identity (`aws sesv2 get-account` and `list-email-identities`, measured 2026-12-19, recorded in `docs/operator-backlog/ses-production-access-for-archipel.md`). In the sandbox SES delivers only to addresses verified one by one. The question is how account e-mail is sent.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A friend who signs up with e-mail and password can verify the address and reset a forgotten password | A password reset asked on production reaches a mailbox never verified in SES (the backlog file's "Done when") |
| No new vendor and no new secret | author | high | A third-party mail service adds an account, an API key and a secret to rotate, outside the AWS account | Secrets and vendors added by the change, read from the diff |
| Passes the apex's strict DMARC | author | high | `sp=reject` with `adkim=s` rejects any message from a subdomain whose DKIM domain does not match the `From` exactly | DKIM `d=` equals the `From` domain in the headers of a received reset |
| Infrastructure as code | operator | medium | The operator chose SES on 2026-12-19, and every account-level resource lives in `infra/shared` | The identity and its DKIM records appear in the `infra/shared` snapshot |

## Decision

**Amazon SES sends Archipel's account e-mails from `archipel.borso.fr`, with the domain identity and Easy DKIM as code in `infra/shared`.** `infra/shared/lib/shared-stack.ts` declares an `EmailIdentity` for `archipel.borso.fr` and its DKIM records in the `borso.fr` hosted zone. The API's SES adapter sends `From` an address at that exact domain, so DKIM aligns strictly under the apex DMARC. It returns an outcome instead of throwing, so a failed send shows a translated message and the player keeps playing anonymously. Production access is requested by the operator through `docs/operator-backlog/ses-production-access-for-archipel.md`. This option alone sends account e-mail without a new vendor or secret, and passes the apex's strict DMARC without loosening it.

This builds on ADR-2026-12-19T1234, `docs/adr/2026-12-19T1234-better-auth-carries-every-app-account.md`, which chose Better Auth for every app's accounts. That record was written on branch `claude/better-auth-migration` and reached `main` when pull request #532 merged on 2026-12-20. It is not on this branch until the branch rebases on `main`.

## Consequences

- `+` A player can create an e-mail and password account, verify it and reset a lost password.
- `+` No new vendor, account or API key. The Lambda sends with its IAM role.
- `+` The apex keeps its "send nothing" records. Only `archipel.borso.fr` is allowed to send, and only DKIM-signed mail.
- `-` Until AWS grants production access, SES delivers only to verified addresses, so a friend's verification or reset never arrives. The delay of AWS's review is unknown, and the request needs `Borso-Admin` rights, so it waits on the operator.
- `-` The identity lives in `infra/shared`, which deploys only when the operator dispatches `shared-deploy`. Archipel's e-mail works only after that dispatch, and the `infra/shared` coverage gate at 100% needs assertions for the new identity.
- `-` The SES price for this volume was not looked up in this session (unknown).
- `~` Bounces and SES refusals are logged with the SES message id. A bounce feedback loop is not part of this decision.
- `~` The shared account factory hard-codes `disableSignUp: true` and passes no `sendResetPassword` (plan, "Dependency on pull request #532"), so slice A1 extends it with a `sendAccountEmail` callback the app injects.

## Amendment, 2026-12-23: only the password reset sends an e-mail

Archipel no longer asks a player to confirm their address (operator, 2026-12-23;
spec Q.O.D. "Does a player confirm their e-mail address?"). Signing up opens the
account at once and sends nothing. The verification message, its link and its
resend are removed, and the shared account factory no longer has a verification
kind. The decision is unchanged for the password reset, which still goes through
Amazon SES. AWS granted production access on 2026-12-23, so SES no longer limits
delivery to verified addresses (measured, evidence in
`docs/operator-backlog/ses-production-access-for-archipel.md`). A production
reset arriving in a mailbox has not been observed yet. Every mention of a
verification or of the wait for production access above and below describes the
state before this date.

What is given up is the cost Option B names: an address can be someone else's.
A password reset gives its owner only part of the account back. The reset
changes the password and ends the open sessions. A passkey added before it stays
in place and still signs in, so whoever opened the account with that address can
come back with one.

## Alternatives considered

### Option A. Amazon SES from archipel.borso.fr, identity in infra/shared (chosen)

- **Raised by:** operator
- **Summary:** as in *Decision*. The operator chose Amazon SES on 2026-12-19 (spec Q.O.D. "How do players identify?"). The sending domain `archipel.borso.fr` was a default taken by the main session on 2026-12-20, open to the operator's veto (plan open question "Which domain sends account e-mails?").
- **Strengths:**
  - Inside the AWS account the repository already uses, with IAM instead of a key.
  - DKIM aligned to the exact `From` domain, so the strict apex DMARC passes.
- **Costs:**
  - An operator backlog item for production access and a `shared-deploy` dispatch.
  - SES price per message, unknown.
- **Rationale:** it meets every criterion once production access is granted.

### Option B. No account e-mail (rejected)

- **Raised by:** author
- **Summary:** the do-nothing option. Accounts are anonymous, Google or passkey. E-mail and password either goes away or works with no verification and no reset.
- **Strengths:**
  - No sender, no backlog item, no DNS change.
- **Costs:**
  - A player who forgets a password loses the account, with its history and groups.
  - An address that is never verified can be anyone's.
- **Rejection rationale:** it loses on the users criterion. The operator chose "e-mail and password, on Better Auth, with Amazon SES" (spec Q.O.D., 2026-12-19), so dropping it is a product call he already made the other way.

### Option C. A third-party mail service (rejected)

- **Raised by:** author
- **Summary:** a transactional mail provider outside AWS sends the two messages through its API.
- **Strengths:**
  - Such services often start outside a sandbox (inferred, not checked for any vendor).
- **Costs:**
  - A new vendor, an account and an API key stored as a secret.
  - DNS records for its DKIM in the `borso.fr` zone anyway.
- **Rejection rationale:** it loses on no new vendor and no new secret. The sandbox wait is the only reason to reopen it, and the operator chose SES knowing the sandbox (backlog file, 2026-12-19).

### Option D. SES from the apex borso.fr (rejected)

- **Raised by:** author
- **Summary:** the same SES setup, sending from an address at `borso.fr` itself.
- **Strengths:**
  - A shorter sender address.
- **Costs:**
  - The apex's `v=spf1 -all`, null MX and DMARC records that say "borso.fr sends no mail" must be rewritten.
- **Rejection rationale:** it loses on passing the apex's strict DMARC without changing it. A subdomain keeps the apex closed.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ verification and reset, after production access | ✗ no reset, no verification | ✓ verification and reset | ✓ verification and reset, after production access |
| No new vendor and no new secret | ✓ IAM role | ✓ nothing added | ✗ new vendor and key | ✓ IAM role |
| Passes the apex's strict DMARC | ✓ DKIM on the exact subdomain | ✓ sends nothing | ✓ with the vendor's DKIM on a subdomain | ✗ apex records rewritten |
| Infrastructure as code | ✓ `EmailIdentity` in `infra/shared` | ✓ nothing to declare | ✗ vendor account set up in its console | ✓ `EmailIdentity` in `infra/shared` |

## Implementation pointers

- Spec: `docs/features/archipel/core-game/spec/spec.md` (Q.O.D. "How do players identify?", error case "An account e-mail cannot be sent", Architectural choices, Production strategy on SES bounces)
- Plan: `docs/features/archipel/core-game/plan/plan.md` (rows "Architectural choices, SES", "Q.O.D. identity", "Error case, e-mail not sent", "Production strategy, SES bounces", section "Dependency on pull request #532", risk register rows on the strict DMARC, the sandbox and the `infra/shared` coverage gate)
- Operator backlog: `docs/operator-backlog/ses-production-access-for-archipel.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `infra/shared/lib/shared-stack.ts` (`createNoMailRecords`, the new `EmailIdentity`), `infra/shared/test/unit/shared-stack.test.ts`, `apps/archipel/api/src/accounts/account-email.setup.ts`, `packages/shared/account-handling/ses-account-email.adapter.ts`, `packages/shared/account-handling/account-handling.core.ts` (on `main` since #532)
- Related ADRs: builds on ADR-2026-12-19T1234 (`docs/adr/2026-12-19T1234-better-auth-carries-every-app-account.md`, on `main`, not yet on this branch)
