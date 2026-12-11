---
status: open
found-in: 'claude/festive-feynman-ga6014'
right: 'The Sentry console of the borsofr organisation'
---

# Last Loop Lépin 2027 Sentry alerts

The 2027 registration reports push failures to Sentry, so the organisers learn that runners stop getting their seat, reminder and bib pushes before a runner asks. Each report is a message tagged `app` = `last-loop-lepin` and `push` = the push kind, with `push.host` and `push.status` on a failed send (`apps/last-loop-lepin/api/src/notifications/notifications.service.ts`).

Create these rules in project `borsofr`, environment `prod`, filtered on tag `app` equal to `last-loop-lepin`:

1. `push`: messages `PushSendFailed`, `PushSendTimedOut` or `PushNotifyFailed` above 10 % of the sends over 10 minutes. Sentry counts events, not sends, so approximate it with a count. The session picked more than 5 such events in 10 minutes as a guess, to tune after the first shotgun. Email the issue owners.
2. Shotgun opening: any event with a 5xx `http.response.status_code` during the 10 minutes after the edition's shotgun opening. Sentry has no rule bound to a stored time, so create a rule firing on the first event of any new issue and mute it outside the opening window by hand.

## Done when

`borsofr` lists both rules, each filtered on `app` = `last-loop-lepin` and environment `prod`.
