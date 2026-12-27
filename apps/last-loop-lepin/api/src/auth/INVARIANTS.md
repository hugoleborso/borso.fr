# Invariants of last-loop-lepin, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Account

- A Google ID token opens no session when Google signed it for another client.
Held by: `auth.service.test.ts` › refuses a token issued for another client id

- A Google ID token opens no session when it comes from an issuer other than Google.
Held by: `auth.service.test.ts` › refuses a token from another issuer

- A Google ID token opens no session once it has expired.
Held by: `auth.service.test.ts` › refuses an expired token

- A Google ID token whose signature does not match its claims is refused.
Held by: `google-identity.adapter.test.ts` › refuses a token whose signature was tampered with

- An account whose email Google has not verified is refused.
Held by: `auth.service.test.ts` › refuses an account whose email Google has not verified

- One Google subject is one account, and a later sign-in refreshes its email and name.
Held by: `auth.service.test.ts` › keeps one account per Google subject and refreshes its email and name

- A Google sign-in on the email of a password account takes that account over: it keeps its id,
  becomes a Google account, and loses its password credential, its sessions and its failed attempts.
Held by: `auth.service.test.ts` › takes a password account over on a Google sign-in for its email, and keeps its id

- When a Google account and a password account held one email before the switch, the Google
  account keeps it and the password account loses password sign-in.
Held by: `api/src/database/copy-accounts-migration.test.ts` › keeps the Google account and shuts the password account out when both exist for one email

- A Google sign-in takes its email from any other account holding it, and that account
  keeps its id at its next Google sign-in.
Held by: `auth.service.test.ts` › gives the email to the Google account signing in, and the other one keeps its id under its new email

- Every account keeps its id, its Google subject and its password hash across the switch to Better Auth,
  and the copy inserts nothing new when it runs again.
Held by: `api/src/database/copy-accounts-migration.test.ts` › copies each account with its id, its Google subject and its password hash

- A Google subject signed in before the switch opens the same account after it.
Held by: `auth.service.test.ts` › keeps the account id of a Google sign-in made before the switch

- A change of the runner profile writes only the details it names, and keeps the others.
Held by: `api/src/registration/registration.controller.test.ts` › keeps the profile fields a change does not name

## Seen value

- Of two changes of one profile detail, the first is kept, and the second is refused until its author has seen the first.
Held by: `api/src/registration/registration.controller.test.ts` › refuses the second of two changes of one detail, and takes it once its author saw the first

## Password credential

- One email has at most one password account, whatever its case.
Held by: `password-account.service.test.ts` › refuses a second password account for the same email, whatever its case

- Two sign-ups for one email sent at once create one password account.
Held by: `password-account.service.test.ts` › creates one password account out of two sign-ups for one email sent at once

- An email a Google account holds cannot create a password account.
Held by: `password-account.service.test.ts` › refuses a password account for an email a Google account holds

- A password is stored as a salted scrypt hash, with its own salt per account.
Held by: `password-account.service.test.ts` › gives two accounts two different salts for the same password

- A password hashed before the switch to Better Auth still signs in, onto the same account.
Held by: `password-account.service.test.ts` › signs in with a password hashed before the switch, onto the same account id

- An unknown email and a wrong password get the same answer.
Held by: `password-account.service.test.ts` › answers the same reason for an unknown email and for a wrong password

- More than 5 sign-in attempts on one email within 15 minutes are refused, the right password included.
Held by: `password-account.service.test.ts` › refuses the sixth attempt within 15 minutes, the right password included, then lets the email in again

- Attempts sent at once are counted one by one, so no more than 5 reach the password check.
Held by: `password-account.service.test.ts` › lets at most 5 of 6 attempts on one email sent at once reach the password check

- After an organiser's reset, the account signs in only once its owner chose a new password.
Held by: `password-account.service.test.ts` › makes the owner of a reset account choose a new password, then signs in with it

- Only an organiser can reset a password.
Held by: `auth.controller.test.ts` › refuses a reset by a runner with 403 and by a signed-out visitor with 401

- A reset reaches only a password account, so an organiser resetting a Google account gets 404.
Held by: `auth.controller.test.ts` › answers 404 to an organiser resetting a Google account

## Password reset link

- No reset link leaves for a Google account, which is told it signs in with Google.
Held by: `password-reset.service.test.ts` › sends nothing to a Google account and says it signs in with Google

- An unknown email gets no link and the same answer as a known one.
Held by: `auth.controller.test.ts` › mails a reset link, takes the new password once, then answers 410 reset-link-expired

- No other flow sends an e-mail, a sign-up included.
Held by: `password-reset.service.test.ts` › sends nothing at a sign-up, nor at a Google sign-in

- More than 5 requests for one email within 60 minutes are refused, whether or not it has an account.
Held by: `password-reset.service.test.ts` › refuses the sixth request within 60 minutes for an address %s, then takes it again

- Requests sent at once are counted one by one, so no more than 5 links leave.
Held by: `password-reset.service.test.ts` › lets at most 5 of 6 requests for one email sent at once leave

- Requests for a link and sign-in attempts are counted apart, so neither blocks nor clears the other.
Held by: `password-reset.service.test.ts` › counts requests apart from sign-ins, so neither blocks nor clears the other

- A link works for one hour.
Held by: `password-reset.service.test.ts` › takes a link for one hour, then refuses it and keeps the old password

- A link works once, even when two resets arrive at once.
Held by: `password-reset.service.test.ts` › changes the password once out of two resets sent at once with one link

- A reset cancels the other unused links of the account, and of no other account.
Held by: `password-reset.service.test.ts` › cancels the other unused links of the account, and no link of another account

- Two different links of one account used at once change the password once.
Held by: `password-reset.service.test.ts` › changes the password once out of two resets sent at once with two links of one account

- A malformed link is refused like one that no longer works, whatever its length or characters.
Held by: `auth.controller.test.ts` › answers 410 reset-link-expired to a link that is %s

- A reset signs the browser out, whichever account was signed in on it.
Held by: `auth.controller.test.ts` › signs out the browser that chose the password, even when another account was signed in on it

- A reset ends every session of the account.
Held by: `password-reset.service.test.ts` › stores the new password and ends every session of the account

- A reset clears the failed sign-in attempts of the email.
Held by: `password-reset.service.test.ts` › clears the failed sign-in attempts, so the new password works at once

- A reset lifts the new password an organiser's reset asks for.
Held by: `password-reset.service.test.ts` › lifts the step an organiser's reset left, so no second password is asked

- A reset never gives a password to a Google account, even one taking the account over at that moment.
Held by: `password-reset.service.test.ts` › gives no password to an account a Google sign-in is taking over at the same moment

- A refused e-mail changes nothing in the answer, and neither the address nor the token reaches the wide event or the error report.
Held by: `password-reset.service.test.ts` › answers the same when SES refuses, and reports the refusal with no address and no token

- A request that fails in the database leaves no token, no address and no password hash in the wide event or in Sentry.
Held by: `password-reset-failure.test.ts` › reports $failure with the statement and the driver code, and no value of the runner

- Only the development server shows the e-mails it recorded.
Held by: `auth.controller.test.ts` › serves the recorded e-mails nowhere but on the development server

## Account session

- A session lasts 30 days and its cookie is httpOnly and SameSite=Lax.
Held by: `auth.controller.test.ts` › POST /google sets a 30-day httpOnly SameSite=Lax cookie and answers the account

- An expired or unknown session reads as signed out, and the cookie is cleared.
Held by: `auth.middleware.test.ts` › returns 401 and clears the cookie when the session has expired

- A session cookie set before the switch to Better Auth reads as signed out, so each member signs in once more.
Held by: `auth.middleware.test.ts` › reads a session cookie set before the switch as signed out

- Signing out deletes the session row.
Held by: `auth.controller.test.ts` › POST /logout deletes the session and clears the cookie

- A state-changing request from another origin is refused.
Held by: `auth.middleware.test.ts` › rejects a state-changing request with a foreign Origin header (403)

## Organiser

- A password account is never an organiser, even with a listed email.
Held by: `password-account.service.test.ts` › never makes an organiser of a password account whose email is listed

- An account is an organiser when its email, in any case, is on the bootstrap organiser
  list the stack sets.
Held by: `auth.service.test.ts` › makes an organiser of an email listed in the bootstrap variable, whatever its case

- An account is an organiser when its email is on an edition's organiser list.
Held by: `auth.service.test.ts` › makes an organiser of an email listed in an edition settings row

- The role is read again at every request, so removing an email takes effect at once.
Held by: `auth.service.test.ts` › re-reads the organiser role on every request

- A signed-in account that is not an organiser is refused the admin routes.
Held by: `auth.middleware.test.ts` › refuses a signed-in account that is not an organiser with 403
