# A runner resets a forgotten Last Loop Lépin password by e-mail

## Goal

A runner whose account uses an e-mail and a password gets back in alone. Today
an organiser has to set a temporary password in the admin and pass it on.
The operator asked on 2026-12-23 to plug the forgotten password flow of
Archipel into Last Loop Lépin, because AWS granted production access to Amazon
SES (`aws sesv2 get-account --region eu-west-3` shows
`ProductionAccessEnabled: true`, measured 2026-12-23).

The smallest change that does it: one link on the sign-in form, one e-mail, one
screen to choose the new password, and the SES identity of the sender.

## Behaviours

### On the site

1. The *Se connecter* form shows "Mot de passe oublié ?" under the password
   field. The *Créer un compte* form does not. The admin sign-in, which offers
   Google only, does not either.
2. That link swaps the form for one e-mail field, filled with the address
   already typed, a button "Envoyer le lien" and a way back to the sign-in form.
3. Once asked, the screen says that the link left if an account with a password
   exists for the address, that it works for one hour, and to look in the spam
   folder.
4. The e-mail's link opens `/compte?reset=<token>`. That page asks for a new
   password, with the length limits of a sign-up. It shows whether or not
   somebody is signed in on the browser, and nothing else of the account page
   shows with it.
5. Once the password is chosen, the page says so and offers one button to the
   sign-in form, at `/compte` with the token gone from the address bar. Choosing
   the password signs this browser out, so the form shows even when another
   account was signed in on it.
6. A link that is unknown, malformed, already used or older than one hour is refused with
   a sentence saying to ask for a new one, and the page offers the way back to
   `/compte`.
7. Every text exists in French and in English, and every screen fits 375 px.

### On the API

8. `POST /api/auth/password/reset-request` takes an e-mail in any case. For a
   password account it sends one e-mail. For an address with no account it
   sends nothing and gives the same answer.
9. For the address of a Google account it sends nothing and answers
   `email-uses-google`, as the password sign-in does today.
10. More than 5 requests for one address within 60 minutes are refused with
    `too-many-attempts`, whether or not the address has an account, and the
    site names the 60 minutes. These requests are counted apart from sign-in
    attempts, so asking for a link never blocks a sign-in, and a sign-in never
    clears the count. Archipel counts per client address. Last Loop Lépin
    counts per e-mail, as its sign-in does, because runners at the race share
    one network.
11. `POST /api/auth/password/reset` takes the token and the new password. In
    one transaction it spends the token, stores the password, ends every
    session of the account, clears its failed sign-in attempts, and lifts the
    "choose a new password" step an organiser's reset may have left.
12. A token works once. Two resets sent at once with one token change the
    password once. A reset also cancels the account's other unused links.
13. A reset never gives a password to a Google account. When a Google sign-in
    took the account over between the e-mail and the click, the link is refused
    as expired. Better Auth's own `resetPassword` creates a password sign-in
    when the account has none, so the API does not call it. Organisers sign in
    with Google only (ADR-2026-12-11T1738), and this keeps it so.
14. Both routes refuse a foreign origin, as the other sign-in routes do.
15. An e-mail SES refuses changes nothing in the answer. The API records the
    refusal in its wide event as `account.email_refused` and reports it to
    Sentry. A sent one records `account.email_message_id`. No token and no
    e-mail address reaches the event or Sentry, a request that fails in the
    database included.

### The e-mail

16. It comes from `Last Loop Lépin <compte@last-loop-lepin.borso.fr>`, in
    French then English in one message, as Archipel's does. Its link points at
    the origin of the stage that sent it.
17. Without a sender configured, as in development and tests, the e-mail is
    recorded in memory instead of sent. The development server alone shows the
    recorded e-mails, at `GET /api/dev/account-emails`.

### Infrastructure

18. `infra/shared` declares the SES domain identity `last-loop-lepin.borso.fr`
    and its three DKIM records. The logical ids of Archipel's identity and
    records do not change, so CloudFormation replaces nothing.
19. The Last Loop Lépin API role may call `ses:SendEmail` on that identity
    only, in production and in previews.

### Shared code

20. What both applications need to send an account e-mail (the SES adapter, the
    recorder, the message and outcome types, the layout of the message) moves
    to `packages/shared/account-handling/`. The words, the page path and the
    sender stay in each application. Archipel's e-mails keep the same subject,
    text and link.

## Defect fixed on the way

- After a sign-out, `/compte` shows the sign-in form alone. It kept the
  registration block of the account that left until a reload, on `main` too
  (inferred from its code). The visual validation found it.
- The next account to sign in on that page never sees the registration or the
  profile of the one that left, which stayed in the page's memory until its own
  answer came back (inferred from the code).

## Decisions taken

- The organiser's temporary password stays. It is the fallback when a runner
  has lost the mailbox, and removing it is the operator's call.
- The sender is a subdomain identity of its own, for the reasons of
  ADR-2026-12-20T1001. SES production access holds for the whole account in
  `eu-west-3`, so no second request is needed.
- The request count has its own table, `password_reset_requests`. The sign-in
  table is purged on a 15-minute window, which would forget a 60-minute one.
  Nothing purges the new table. The count starts again at 1 once its hour is
  over, so the table keeps one row per address asked, with or without an
  account (operator, 2026-12-23). It joins the secret tables hidden from the
  production reader and from preview clones.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| password_reset_requests | part of the sign-in protection, one counter per e-mail, never purged, shown on no screen | "Envoyer le lien" on the forgotten password form | its own counter, apart from the sign-in attempts, filtered by hour and not emptied, 2026-12-23 |

## Out of scope

- Confirming the address of a new account by e-mail. No sign-up sends one.
- A reset for a Google account.
- The dispatch of `shared-deploy`, which only the operator makes. Until it
  runs, SES refuses the e-mails.
  `docs/operator-backlog/last-loop-lepin-mail-identity.md` holds it.
