---
summary: 'A push subscription can work here: on PR #568 headless Chromium subscribed after about 27 s, and a headed one with a notification daemon received a push whose tap opened the page. `push service not available` was seen on 2026-12-03, so try before writing a row off as a tool gap.'
triggers:
  output:
    - 'push service not available'
    - 'Blocked by this browser'
---

# Headless Chromium and the push service

This entry said until PR #568 that no browser pass here can hold a push. Two
validation reports copied it and left two rows UNVERIFIABLE. A later round of the
same day tried, and it worked.

| When | What | Result |
| --- | --- | --- |
| 2026-12-03 | Playwright, `grantPermissions(['notifications'])` | `AbortError: Registration failed - push service not available` |
| 2026-12-23 | headless Chromium, `Alertes de vote` switched on | subscribed to `fcm.googleapis.com` after about 27 s, and received the push |
| 2026-12-23 | headed `agent-browser` under `dbus-run-session`, with a small Python daemon owning `org.freedesktop.Notifications` | received a real push, and a tap on it opened the vote |

All three are observations. What differs between the two dates is unknown.

## What to do

- Wait at least 30 s for the subscription before calling it impossible.
- For the tap on a notification, use the headed form with a daemon.
- A device subscribed seconds earlier was answered as expired and removed at the
  first push, in 1 of 3 runs (cause unknown). Repeat the run before reporting it.
- Keep holding the worker in a unit test with stand-in globals, as
  `apps/pragma/site/src/sw/service-worker.test.ts` does, and the pruning on a 404
  or 410 in the API's own tests.
