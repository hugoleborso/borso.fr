---
status: open
found-in: 'branch claude/gracious-hamilton-oxawpy'
right: 'A dispatch of shared-deploy'
---

# Create the SES identity that sends Last Loop Lépin's password e-mails

`infra/shared/lib/shared-stack.ts` declares the SES domain identity
`last-loop-lepin.borso.fr` and its DKIM records. Only `shared-deploy` creates
them. Until then SES refuses every password reset e-mail of Last Loop Lépin,
and the API records `account.email_refused`.

SES production access is granted for the whole account in `eu-west-3`
(measured 2026-12-23), so nothing else has to be asked of AWS.

1. After the merge, dispatch `shared-deploy`.
2. Check the identity:

```sh
aws sesv2 get-email-identity --email-identity last-loop-lepin.borso.fr --region eu-west-3
```

## Done when

- That command shows `VerifiedForSendingStatus: true` and
  `DkimAttributes.Status: SUCCESS`.
- A reset asked on `https://last-loop-lepin.borso.fr/compte` reaches a mailbox.
