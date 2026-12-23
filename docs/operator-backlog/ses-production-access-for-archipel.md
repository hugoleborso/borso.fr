---
status: open
found-in: '#556'
right: 'a shared-deploy dispatch, then AWS write as Borso-Admin (SES account settings)'
---

# Take Amazon SES out of its sandbox for Archipel's account e-mails

Archipel offers an e-mail and password account. Its "forgot password"
message needs a sender. The operator chose Amazon SES on 2026-12-19.

SES in `eu-west-3` is in the sandbox today: `aws sesv2 get-account --region eu-west-3`
returned `ProductionAccessEnabled: false` with a quota of 200 messages a day,
and `aws sesv2 list-email-identities` returned no identity (measured 2026-12-19).
In the sandbox, SES delivers only to addresses verified one by one, so a friend
who forgets a password would receive nothing.

What the code already does:

- `infra/shared/lib/shared-stack.ts` declares the domain identity
  `archipel.borso.fr` (`ArchipelMailIdentity`) and one Route 53 CNAME per
  DKIM token, in the `borso.fr` hosted zone, in `eu-west-3`. Each record is
  named `<token>._domainkey.archipel.borso.fr.`, the full host name SES gives,
  which `infra/shared/test/unit/shared-stack.test.ts` asserts.
- The Archipel API sends from `Archipel <compte@archipel.borso.fr>` and its
  role may call `ses:SendEmail` on that identity only
  (`apps/archipel/cdk/lib/stack.ts`).
- Signing up sends no e-mail. A refused send never fails a reset request. The
  API records the refusal in its wide event as `account.email_refused`.

Steps, in order:

1. After the merge, dispatch `shared-deploy`. It creates the identity and the
   DKIM records. No other deploy creates them.
2. A `Borso-Admin` session checks the identity:
   `aws sesv2 get-email-identity --email-identity archipel.borso.fr --region eu-west-3`
   must show `VerifiedForSendingStatus: true` and
   `DkimAttributes.Status: SUCCESS`. DNS propagation delays the check by an
   unknown amount.
3. The same session requests production access:

```sh
aws sesv2 put-account-details --region eu-west-3 \
  --mail-type TRANSACTIONAL \
  --website-url https://archipel.borso.fr \
  --use-case-description "Account e-mails (address confirmation and password reset) for a private board game played among friends. One message per account request, no marketing." \
  --contact-language EN \
  --production-access-enabled
```

AWS reviews the request. The delay of that review is unknown.

Until step 3 is granted, an account e-mail reaches only an address verified in
SES by hand (`aws sesv2 create-email-identity --email-identity <address>`).

## Done when

- `aws sesv2 get-account --region eu-west-3` shows `ProductionAccessEnabled: true`.
- A password reset asked on the production Archipel site reaches an address
  that was never verified in SES.

## Evidence

Measured on 2026-12-23, as `Borso-Admin`, after `shared-deploy` ran on the merge of #556.

- `aws sesv2 get-email-identity --email-identity archipel.borso.fr --region eu-west-3` answered `VerifiedForSendingStatus: true` and DKIM `SUCCESS`.
- `put-account-details` was sent at 00:02:53 UTC, and `aws sesv2 get-account` then answered `ProductionAccessEnabled: true` with the review `GRANTED`.
- No e-mail to a real mailbox has been observed yet.

What is left: a password reset asked on production, seen arriving in a mailbox SES never verified.
