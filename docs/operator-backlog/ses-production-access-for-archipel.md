---
status: open
found-in: 'branch claude/festive-knuth-c5cowa, pull request not open yet'
right: 'AWS write as Borso-Admin (SES account settings), then a shared-deploy dispatch'
---

# Take Amazon SES out of its sandbox for Archipel's account e-mails

Archipel offers an e-mail and password account. Its "forgot password" and
"verify e-mail" messages need a sender. The operator chose Amazon SES on
2026-12-19.

SES in `eu-west-3` is in the sandbox today: `aws sesv2 get-account --region eu-west-3`
returned `ProductionAccessEnabled: false` with a quota of 200 messages a day,
and `aws sesv2 list-email-identities` returned no identity (measured 2026-12-19).
In the sandbox, SES delivers only to addresses verified one by one, so a friend
who signs up would receive nothing.

1. The domain identity and its DKIM records ship as code in `infra/shared`,
   in the Archipel pull request. The operator dispatches `shared-deploy` after
   the merge.
2. A `Borso-Admin` session checks the identity is verified:
   `aws sesv2 get-email-identity --email-identity <the domain the stack declares> --region eu-west-3`.
3. It requests production access with `aws sesv2 put-account-details`
   (mail type `TRANSACTIONAL`, the site URL, a use case that says account
   e-mails for a private game among friends). AWS reviews the request, and the
   delay of that review is unknown.

## Done when

- `aws sesv2 get-account --region eu-west-3` shows `ProductionAccessEnabled: true`.
- A password reset asked on the production Archipel site reaches an address
  that was never verified in SES.
