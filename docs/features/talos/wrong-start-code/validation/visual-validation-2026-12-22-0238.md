# Visual validation — A wrong start code says « Code incorrect »

- Continues: [`visual-validation-2026-12-22-0228.md`](./visual-validation-2026-12-22-0228.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/login
- Run at: 2026-12-22T02:42:10Z
- Tooling: agent-browser 0.45.0

Only the rows asked for were checked, at 375 x 812, and they keep the numbers of the earlier report. "Real" means the local API gave the answer. "Stubbed" means the browser was given that status. Dropped connections were made in the browser. Passkeys come from a virtual authenticator.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | A wrong start code (401 on the registration options) shows « Code incorrect » | Type `nope`, press « Créer la passkey » | Real: `registration/options 401`, alert text `Code incorrect`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/01-wrong-code.png` | PASS |
| 03 | Behaviour 3 | A passkey the API refuses (401 on a verification) shows « Passkey refusée » when creating the first passkey | Right code, delete the stored challenge while the verification is held | Real: `registration/verification 401`, alert text `Passkey refusée`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/03-creating-refused-401.png` | PASS |
| 04 | Behaviour 3 | Same, 400 | Right code, verification answered 400 | Stubbed: alert text `Passkey refusée`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/03-creating-refused-400.png` | PASS |
| 05 | Behaviour 3 | A passkey the API refuses (401) shows « Passkey refusée » when signing in | Sign in with a passkey the database does not know, then with a known one whose challenge is deleted | Real: `login/verification 401` twice, alert text `Passkey refusée`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/03-signin-unknown-passkey.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/03-signin-refused-401.png` | PASS |
| 06 | Behaviour 3 | Same, 400 | Sign in, verification answered 400 | Stubbed: alert text `Passkey refusée`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/03-signin-refused-400.png` | PASS |
| 09 | Behaviour 5 | A cancelled passkey prompt still shows « Passkey annulée », creating and signing in | Make the browser refuse the ceremony (user verification off) | Options 200, no verification sent, alert text `Passkey annulée`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-creating-cancelled.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-signin-cancelled.png` | PASS |
| 10 | Behaviour 5 | Too many attempts (429) still shows « Connexion impossible », creating and signing in | Submit a wrong code 11 times. Sign in with an unknown passkey 11 times | Real: the eleventh answers 429 on `registration/options` and on `login/verification`, and the alert text becomes `Connexion impossible`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-creating-429.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-signin-429.png` | PASS |
| 11 | Behaviour 5 | Any other failure the API answers still shows « Connexion impossible » (500), creating and signing in | Options, then verification, answered 500, on both flows | Stubbed: alert text `Connexion impossible` four times. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-creating-options-500.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-creating-verification-500.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-signin-options-500.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/05-signin-verification-500.png` | PASS |
| 12a | Behaviour 6 | A connection that drops before the API answers shows « Connexion impossible », creating the first passkey | Drop the options request, then in a fresh page the verification request | `net::ERR_CONNECTION_RESET` each time, alert text `Connexion impossible`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/06-creating-options-drop.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/06-creating-verification-drop.png` | PASS |
| 12b | Behaviour 6 | Same, signing in | Drop the options request, then in a fresh page the verification request | `net::ERR_CONNECTION_RESET` each time, alert text `Connexion impossible`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/06-signin-options-drop.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-0238/06-signin-verification-drop.png` | PASS |

## Notes

- Coverage limit on 09: headless Chromium shows no passkey sheet, so nobody pressed a real cancel button. The browser's own refusal stood in for it. An `AbortError` was not produced.
- Control: the right code created a passkey, and that passkey signed in, both landing on `/`.
- The passkey, sessions and attempts this run added to the local database were deleted after it.

## Verdict: PASS
