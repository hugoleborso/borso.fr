# pragma stays in place on a phone, calls less and goes back where it should

## Who it is for

The band, on phones, before and during a rehearsal. The quality board holds pragma to zero production Sentry errors, zero open issues, zero open bug reports and a p95 of 2000 ms (`docs/quality/targets.md`).

## Evidence

Measured on 2026-12-22, in Sentry, CloudWatch and the Lambda logs.

- `BORSOFR-S`, `ScreenPlacementBreach`: 31 events since 2026-11-15, 5 in the last 7 days. Most are `tab-bar-off-visible-bottom` on an iPhone in standalone mode, others come from Firefox on Android and on a desktop. In event `f382d3553cc9474b903bd1913c0fc28b` the tab bar sat at `top -193, bottom -136` on a layout 802 px high, with a visible area of `top 185.9, bottom 49.4`, so the browser gave a negative visible height.
- `BORSOFR-17` (`StreaksReadFailed`, `NetworkError when attempting to fetch resource`, 1 event) and `BORSOFR-Q` with `BORSOFR-13` (`read-batch-failed`, status `none`, 4 events): no HTTP answer reached the phone.
- Over 7 days `GET /api/concert-registrations/upcoming` answered 1065 times and `GET /api/realtime/ticket` 850 times, the two most called routes. Seen from the browser over 14 days, the ticket call has a p50 of 942 ms and a p95 of 46.9 s, and 134 more ended in error at a p50 of 30 s.
- Gateway p95 is 1951 ms. 348 of 2911 invocations were cold, with an init of 838 ms on average. The slowest averages are `/api/me` 589 ms, `/api/songs` 474 ms, `/api/read-batch` 474 ms, `/api/instruments` 409 ms and `/api/members` 383 ms.
- A member's open bug report, 2026-11-15: « Les retours en arrière ne ramènent pas vers la page parente dans l'historique » (going back does not lead to the parent page).

## Behaviours

1. The bottom bar stays at the bottom of the visible screen when the browser reports a visible area that cannot exist, such as a negative height.
2. The placement check still reports a bar or a field a member cannot see, and reports nothing from a measurement that cannot be true.
3. A read that fails because the phone has no network reaches Sentry from no reporter. A read that fails with an HTTP status or an unreadable body still does.
4. A page left open, hidden or offline, with nobody touching it for nine minutes, does not keep asking for a realtime ticket or for the upcoming concerts. A member still sees another member's change live, and coming back to the page still shows current concerts. The first touch, key, scroll or return to the tab reconnects and refreshes it. A scene mode or a recording, watched hands free, stays live. The cause was a socket that API Gateway closes after ten idle minutes and that the page reopened for nobody.
5. A warm read waits on fewer sequential steps than before, where a trace shows a needless one. The proof is a trace, a query count or a local measurement, stated beside the change. A gain in production is labelled inferred.
6. The back control of a page leads to its parent page, and the browser's own back does not bounce between the two.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| idempotent_write | part of the change a member sent: the answer of the server, kept 30 days or until the member is deleted | every form of pragma that changes something, when its change reaches the server | no screen shows it, because such a screen would serve no purpose, 2026-12-23 |

## Out of scope

- More memory, more concurrency, a warmer. The operator decides those.
- Ideas that `docs/features/pragma/lambda-cold-start/findings.md` measured and refuted.
