# Visual validation — Lessons from PR #562

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5181/
- Run at: 2026-12-23T08:39:23Z
- Tooling: agent-browser 0.45.0

The spec is in the short form. Only behaviour 6 shows in a browser. Behaviours 1 to 5 say what an API logs or sends to Sentry, and 7 and 8 say what a repository gate accepts. They get no row here and belong to the technical validation.

How the race was made: a page script wrapped `window.fetch`, let `GET /api/me` reach the real API, and kept its answer from the app until released. The read was started the way a player starts it, with Account, Back to Settings, then Account again after the 2 s stale time. No answer was faked. The account `ada-1798015082@example.com` was created through the sign-up screen. All widths are 375 × 812.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 6 | On Archipel's account screen, a sign-out stays a sign-out when a read of the account begun before it answers after it. | Hold the read, press "Sign out", release the read, wait 1.5 s | Read sent at 16384 ms, sign-out answered at 17255 ms, read delivered at 18524 ms with Ada's account. The sign-in form was shown before and after the delivery, with no "Sign out" button. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/01-read-in-flight-before-sign-out.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/01-signed-out-read-still-held.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/01-after-late-answer.png` | PASS |
| 02 | Behaviour 6, implied | The sign-out also holds after a reload | Reload `/account` after row 01 | Sign-in form shown. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/02-after-reload.png` | PASS |
| 03 | Behaviour 6, implied | The same sign-out by a real touch, in French, with dark mode and reduced motion emulated | `scripts/phone.sh touch 'text=Se déconnecter'` with the read held, then release | `isRealTouch: true`. Sign-out answered at 7601 ms, read delivered at 8933 ms, and the sign-in form stayed. No element passes the right edge, before or after. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/04-fr-dark-before.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/04-fr-dark-touch-after-late-answer.png` | PASS |
| 04 | Behaviour 6, implied | The reverse holds: a sign-in is not undone by a signed-out read that answers late | Hold a read that answers `{"player":null}`, sign in by password, release | Sign-in answered at 5104 ms, read delivered at 6166 ms, and the profile stayed. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/03-sign-in-after-late-guest-read.png` | PASS |
| 05 | Reachability | The account screen offers a way to create an account | "No account? Create one", fill the three fields, "Create the account" | The profile of the new account opened. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/01-signed-up.png` | PASS |

Control for row 01: the same steps, in a browser served `account.queries.ts` without its `cancelQueries` line, brought Ada's profile and its "Sign out" button back after the sign-out. The method therefore detects the defect. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0835/05-control-without-the-fix.png` shows it. Only the browser's copy of the file was changed.

`agent-browser errors` listed no page error in the runs of rows 01, 03 and 04. No defect was seen on the screens reached.

## Notes

No row is FAIL or UNVERIFIABLE.

## Verdict: PASS
