# Visual validation — A runner resets a forgotten Last Loop Lépin password by e-mail

- Continues: [`visual-validation-2026-12-23-0121.md`](visual-validation-2026-12-23-0121.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/compte
- Run at: 2026-12-23T01:38:45Z
- Tooling: agent-browser 0.45.0

Only rows 10, 11, 12, 30, 42 and D1 of the earlier report were rechecked, on commit `31b88dd8a`. Browser rows ran in French at 375 x 812. No element passed the right edge on the screens of rows 10, 11 and 12 and the first sign-out of D1, where it was measured. The browser reported no page error.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 10 | Behaviour 5 | Once the password is chosen, the page says so and offers one button to the sign-in form, at `/compte` with the token gone | Signed out, open Rosa's link, save a password, press "Se connecter" | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/10-a-saved-signed-out.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/10-b-sign-in-form.png`. "Ton nouveau mot de passe est enregistré." and one button, then URL = `/compte` with the sign-in form | PASS |
| 11 | Behaviour 5 | Choosing the password signs this browser out, so the form shows even when another account was signed in on it | Sign in as Gina, open Remy's link, save, press "Se connecter", reload. Repeat with Gina's `/api/auth/me` answer held 6 s, so that it lands after the save | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/11-a-gina-signed-in.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/11-b-saved-while-other-signed-in.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/11-c-sign-in-form-after.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/11-d-late-read-after-reset.png`. The sign-in form shows and still shows after the reload. With the late answer, the recorded page never shows Gina again | PASS |
| 12 | Behaviour 5 | The new password signs in and the old one does not | In the browser of row 11, sign in as Remy with each | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/12-a-old-password-refused.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/12-b-new-password-signed-in.png`. The old one gives "Adresse ou mot de passe incorrect.", the new one shows Remy's account | PASS |
| 30 | Behaviour 16 | It comes from `Last Loop Lépin <compte@last-loop-lepin.borso.fr>` | Synthesize the production and preview stacks with `cdk synth`, start a second API with the address read from the production template, ask for a link, and read the request its local SES stand-in received | Both templates hold `ACCOUNT_EMAIL_ADDRESS` = `compte@last-loop-lepin.borso.fr`. The request holds `FromEmailAddress` = `=?UTF-8?B?TGFzdCBMb29wIEzDqXBpbg==?= <compte@last-loop-lepin.borso.fr>`, which decodes to `Last Loop Lépin <compte@last-loop-lepin.borso.fr>` | PASS |
| 42 | Defect fixed on the way | The next account to sign in on that page never sees the registration or the profile of the one that left | Hold every `/api/me/` answer 2.5 s and record each text the page shows. (a) Gina, registered, signs out, then Remy signs in. (b) Iris, registered, has her session ended by a reset sent from outside the browser, then Remy signs in. (c) Same as b, then Zoe creates an account. (d) Same as b, then Remy opens the registration page | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-a-remy-answer-pending.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-b-remy-answered.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-c-iris-signed-in.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-d-iris-session-ended-elsewhere.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-e-remy-after-iris-pending.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-f-remy-after-iris-answered.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-g-remy-registration-page.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/42-h-zoe-signed-up-after-iris.png`. In a, b and c the page shows only the new account's name and "Déconnexion" while the answer is held, then "Tu n'as pas d'inscription pour cette édition." In d the emergency contact and phone fields are empty | PASS |
| D1 | Defect fixed on the way | After a sign-out, `/compte` shows the sign-in form alone | With no reload, sign out as Remy without a registration, as Gina with one, and as the organiser. Repeat as Gina with her `/api/auth/me` answer held 5 s, so that it lands after the sign-out | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/D1-a-after-sign-out-no-registration.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/D1-b-gina-registration.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/D1-c-after-sign-out.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0134/D1-d-late-read-after-sign-out.png`. The sign-in form, with the test sign-in card, is the only content after each sign-out, with no "Mon inscription". Every change of the page was recorded for Gina and the organiser. For Remy it was read once after 1.5 s | PASS |

## Notes

No row is FAIL or UNVERIFIABLE.

What the proofs do not cover:

- Row 30 was UNVERIFIABLE in the earlier report because the address had been typed in by the validation. It now comes from the synthesized template. No deployed stage was observed. The production API had no `ACCOUNT_EMAIL_ADDRESS` when read with `aws lambda list-functions`, and no preview API was listed. No request went to SES itself.
- Gina and the organiser signed in through the test sign-in card, which exists only where the test seed is on. Google sign-in was not driven. Remy, Iris and Zoe used the password forms.

Rows added to local databases, left in place. On the dev server, the `registration-open` fixture with the edition `lepin-2027`, the accounts gina, rosa, remy, iris and zoe at `vv.test`, and the registrations of Gina and Iris. On the second API's own database, the account sam at `vv.test`.

## Verdict: PASS
