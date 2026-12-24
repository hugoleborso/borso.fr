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
4. A page left open, hidden or offline, with nobody touching it for nine minutes, does not keep asking for a realtime ticket or for the upcoming concerts. A member still sees another member's change live, and coming back to the page still shows current concerts. The first touch, key, scroll or return to the tab reconnects and refreshes it. A visitor who is not signed in has no socket, and gets the same refresh. A scene mode or a recording, watched hands free, stays live. The cause was a socket that API Gateway closes after ten idle minutes and that the page reopened for nobody.
5. A warm read waits on fewer sequential steps than before, where a trace shows a needless one. The proof is a trace, a query count or a local measurement, stated beside the change. A gain in production is labelled inferred.
6. The back control of a page leads to its parent page, and the browser's own back does not bounce between the two.
7. The practice screen shows the title of the current song under its header at every width. The header covered it on phones and tablets, because the class that pins a header was shared without the code that keeps room for it. On a phone held sideways that header scrolls away with the page, so the song and "Next" can be read above the buttons.
8. A read or a change that fails tells the member so in a sentence of their language, never in a code such as `unknown-error` or `songs 500`. One place says it for every screen, public pages included, so a new screen cannot forget it. It is visible over an open sheet, and after the sheet is closed. One such sentence never starts a scroll on a page that fits a phone of 375 x 667 or a computer of 1280 x 720. A list of the same elements may scroll, on a page with a header and tabs too, once its last row comes near the bottom of the screen. So may a page told two sentences at once, until the refusal is closed. So may the page of a song on a phone, when the names of the song and the artist together are long, as behaviour 33 of `screens-fit` says. With short names it never does. A refusal says that a change was refused or not saved, and in which section, so its height never depends on what was typed. When the server gives a reason, such as the sketch that uses an inspiration, the reason is said instead, and may start a scroll when it names a long title. The words typed and the buttons that send it again or drop it are behind "Show". A refusal with nothing typed and nothing to send again has no "Show": the cross that drops it stands beside the sentence. In the stage of a setlist, the buttons that change song stay on the screen of a phone held sideways.
   - A failed read says the latest data could not be loaded, with or without a saved copy, for as long as a read of the shown screen is in error. It says it once, however many reads failed. When the server answers that the record does not exist, it says that the content cannot be found, and does not blame the connection.
   - A failed change says it could not be saved, until the member closes the sentence or the same change goes through.
   - A screen says more only when it knows more, such as a track another song holds, a wrong password or a note not saved in its open sheet. The one place then stays quiet, but only while that sentence is on the screen, so nothing is said twice and nothing goes silent. A refused change and a change set aside are said in the same place, as behaviour 8 of `writes-survive-the-network` describes. Once the sentence of a screen is gone, the one place says a change that was not saved, with the words typed and the reason when it is known. A failure that the application does not keep and that holds no text to give back, such as a wrong password, is said only by its form.
   - A calculation that rests on a read that failed, such as the free slots without the calendars of the members, is not shown as if it were whole.
   - After a refused save, the sheet stays open with the focus in it, and Escape still closes it. The first press on a control while a field has the focus reaches that control.
   - A screen whose data could not be read states nothing false about it, such as an empty list, a count of zero or a member with no name. A name that could not be read shows as nothing, never as an identifier or as "nobody". The rest of the page stays.
9. The practice header shows a long setlist name whole, on more lines, inside the screen, and "Next song" shows the new song from its title.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| idempotent_write | part of the change a member sent: the answer of the server, kept 30 days or until the member is deleted | every form of pragma that changes something, when its change reaches the server | no screen shows it, because such a screen would serve no purpose, 2026-12-23 |

## Out of scope

- More memory, more concurrency, a warmer. The operator decides those.
- Ideas that `docs/features/pragma/lambda-cold-start/findings.md` measured and refuted.
