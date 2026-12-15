---
status: open
found-in: 'claude/festive-feynman-ga6014'
right: 'The Sentry console of the borsofr organisation'
---

# Last Loop Lépin 2027 Sentry alerts

The 2027 registration reports four kinds of failure to Sentry, so the organisers learn that a runner is stuck before the runner asks. Each report is an error-level message tagged `app` = `last-loop-lepin` and one of these tags:

- `push` = the push kind, with `push.host` and `push.status` on a failed send. Messages `PushSendFailed`, `PushSendTimedOut` and `PushNotifyFailed` (`apps/last-loop-lepin/api/src/notifications/notifications.service.ts`).
- `shotgun` = the refusal reason of a refused click, such as `shotgun-not-open` or `already-registered`, in message `ShotgunRequestRefused`; or `commit-conflict` in message `ShotgunCommitConflict` when a click still conflicts after every retry (`apps/last-loop-lepin/api/src/registration/registration.service.ts`).
- `payment` = the refusal reason of a "Payé" tap on a request that can no longer be paid, such as `request-withdrawn` or `seat-expired`, in message `PaymentMarkRefused` (`apps/last-loop-lepin/api/src/registration/admin-registration.service.ts`).
- `auth` = the denial reason of a Google sign-in, `invalid-token`, `email-unverified` or `misconfigured`, in message `GoogleSignInDenied` (`apps/last-loop-lepin/api/src/auth/auth.service.ts`).

Create these rules in project `borsofr`, environment `prod`, filtered on tag `app` equal to `last-loop-lepin`:

1. `push`: messages `PushSendFailed`, `PushSendTimedOut` or `PushNotifyFailed` above 10 % of the sends over 10 minutes. Sentry counts events, not sends, so approximate it with a count. The session picked more than 5 such events in 10 minutes as a guess, to tune after the first shotgun. Email the issue owners.
2. `shotgun` conflict: any `ShotgunCommitConflict` message. One means a runner's click failed with a 500, so alert on the first. Email the issue owners.
3. `shotgun` refusals: `ShotgunRequestRefused` messages above 50 in 10 minutes. Refusals are expected at the opening (early clicks, second clicks), so this only flags a burst of them, which points at a wrong opening time or a broken profile form. The session picked 50 as a guess, to tune after the first shotgun. Email the issue owners.
4. `payment`: any `PaymentMarkRefused` message. Each one is an organiser who tapped "Payé" on a seat that had expired, been withdrawn or been refunded, so a payment arrived for a seat the runner no longer holds and the organisers must refund or re-seat that runner. Email the issue owners.
5. `auth`: `GoogleSignInDenied` messages above 10 in 10 minutes, or any with `auth` = `misconfigured`, which means no Google client id is set and nobody can sign in. The session picked 10 as a guess. Email the issue owners.
6. Shotgun opening: any event with a 5xx `http.response.status_code` during the 10 minutes after the edition's shotgun opening. Sentry has no rule bound to a stored time, so create a rule firing on the first event of any new issue and mute it outside the opening window by hand.

## Done when

`borsofr` lists the six rules, each filtered on `app` = `last-loop-lepin` and environment `prod`.
