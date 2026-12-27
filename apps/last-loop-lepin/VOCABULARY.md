# Vocabulary — last-loop-lepin

The application runs a backyard-ultra style race: the whole field sets off on
the same loop at every hourly top, and anyone who is not back before the next
top is out. Three groups use it. Organisers prepare the race and record the
loops from an admin screen, runners can confirm their own loop from their
phone, and spectators follow the standings live. This page fixes the words for
the things the code handles, so a name chosen while writing matches the name
already in the tree.

The rules each term holds, and the tests that hold them, sit beside the code
in the `INVARIANTS.md` its `Invariants:` line names. The repository's own
words are in [`docs/VOCABULARY.md`](../../docs/VOCABULARY.md).

## Account

A person signed in to the site. Runners, relay members and organisers all have
one. Its sign-in method is either Google, one account per Google subject whose
email and display name are refreshed at every sign-in, or a password. A Google
sign-in on the email of a password account takes that account over, and it
becomes a Google account. Only a Google account can be an organiser.

Lives in: `api/src/auth/`

Invariants: `api/src/auth/INVARIANTS.md`

## Account session

An account's signed-in session, held on the server for 30 days in
`auth_session` and referenced by the signed `lastloop_session` cookie that
Better Auth sets.

Lives in: `api/src/auth/`

Invariants: `api/src/auth/INVARIANTS.md`

## Bib

The number pinned to a runner, which is how organisers and screens pick them
out on race day.

Lives in: `api/src/runner/`

Not to be confused with: the slug, which is the identifier used in URLs and in
every reference from another table.

## Catch-up punch

A punch the organisers add after the fact, for a loop a runner ran but nobody
recorded.

Lives in: `api/src/punch/`

Invariants: `api/src/punch/INVARIANTS.md`

## Claim deadline

The moment an unclaimed click is lost: 10 minutes after the server recorded
it. The sweep deletes the click then and its seat goes to the next in line.

Lives in: `domain/registration-limits.core.ts`

Invariants: `api/src/registration/INVARIANTS.md`

## Claim token

The random secret the API answers a signed-out click with. The site keeps it in
the browser and sends it with the sign-in to claim the click. The API stores
only its SHA-256.

Lives in: `api/src/registration/`, `site/src/lib/unclaimed-request.utils.ts`

Invariants: `api/src/registration/INVARIANTS.md`

## Corral

The waiting area where a runner who has finished their loop early stands until
the next hourly top.

Lives in: `api/src/punch/`, where the rule it explains sits in `punch.core.ts`

## Correction

An edit an organiser makes to a punch's finishing instant after it was
recorded.

Lives in: `api/src/punch/`

Invariants: `api/src/punch/INVARIANTS.md`

Not to be confused with: a void, which keeps the punch but stops it counting.

## Did not finish

A runner who is out of the race, either because the organisers recorded it,
because they missed a loop, or because they did not start: no punch at all once
the first loop has closed.

Lives in: `api/src/punch/`

Invariants: `api/src/punch/INVARIANTS.md`

## Edition

One running of the race: one day, one track, one field of runners.

Lives in: `api/src/edition/`

Invariants: `api/src/edition/INVARIANTS.md`

## Edition settings

What the organisers set per edition for its registration: the shotgun opening,
the solo and relay seat counts, the relay team size, the bib price, the relay
team price, the payee details, the group link, the licence or PPS switch, the
stations and the organiser list.

Lives in: `api/src/edition/`

Invariants: `api/src/edition/INVARIANTS.md`

## Edition status

Where an edition sits between being prepared and being over.

Lives in: `api/src/edition/`

## Fastest lap

The shortest single loop of the whole edition.

Lives in: `domain/fastest-lap.core.ts`

## Follow

A device's choice to get a push at each station passage and loop finish of one
runner of one edition. It needs no account, and is kept per device.

Lives in: `api/src/notifications/`

Invariants: `api/src/notifications/INVARIANTS.md`

## GPX track

The course file the organisers upload, and the distance, climb and coordinates
derived from it.

Lives in: `api/src/helpers/gpx/`, stored on the edition by `api/src/edition/`

## Hourly top

The moment a loop starts: `startsAt` plus a whole number of intervals.

Lives in: `api/src/edition/`

## Loop

One circuit of the track, run by the whole field between two hourly tops.

Lives in: `api/src/edition/`

Not to be confused with: a punch, which is the record that one runner closed
one loop. A loop exists whether or not anyone punched it.

## Loop duration

How long a runner took over one loop.

Lives in: `api/src/punch/`

## Loop index

Which loop a punch belongs to.

Lives in: `api/src/punch/`

## Organiser

An account whose email is on an edition's organiser list, or on the
`ORGANISER_BOOTSTRAP_EMAILS` list the stack sets. Only an organiser reaches the
admin screens and their routes. The role is read again at every request.

Lives in: `api/src/auth/`

Invariants: `api/src/auth/INVARIANTS.md`

## Password credential

The salted scrypt hash a password account signs in with, one per email, kept
in `auth_account` beside the account's sign-in row in `auth_user`. An organiser
can replace it with a temporary password, which its owner must change at the
next sign-in. Its owner can replace it alone with a **password reset link**.

Lives in: `api/src/auth/`

Invariants: `api/src/auth/INVARIANTS.md`

Not to be confused with: the claim token, which claims a signed-out shotgun
click and signs nobody in.

## Password reset link

The link e-mailed to the owner of a password account who asked for one, to
choose a new password without the old one. It opens `/compte?reset=<token>`,
works once and for one hour, and using it cancels the account's other unused
links. The token waits in `auth_verification`, and `password_reset_requests`
counts the requests of each email.

Not to be confused with: the temporary password an organiser sets by hand on a
**password credential**.

Lives in: `api/src/auth/`, `domain/password-reset-link.core.ts`

Invariants: `api/src/auth/INVARIANTS.md`

## Payment reference

The `3L-` code a seat holder writes on the transfer, four characters with no
`0`, `O`, `1` or `I`. A relay team's reference is also its join code. It is
drawn the first time a request of an account keeps a place: at a signed-in
click, or at the claim of an unclaimed request, which has none. The account
keeps it when it clicks again after its place ended, unless that place was a
relay team another runner still belongs to. The team then keeps the reference
as its join code, and the account draws a new one.

Lives in: `domain/payment-reference.core.ts`, `api/src/registration/`

Invariants: `api/src/registration/INVARIANTS.md`

## Punch

The record that one runner closed one loop, at one instant.

Lives in: `api/src/punch/`

Invariants: `api/src/punch/INVARIANTS.md`

## Push subscription

One device's Web Push address, keyed by a device id the browser keeps. It
carries the language its pushes are written in, the account signed in when it
subscribed, if any, and whether it wants the shotgun opening push.

Lives in: `api/src/notifications/`

Invariants: `api/src/notifications/INVARIANTS.md`

## Rank

A runner's place in the standings.

Lives in: `domain/standings.core.ts`

## Relay team price

What one relay team pays, once, with its payment reference. The organisers set
it per edition, next to the bib price a solo runner pays. An edition saved
before it had one charges the bib price. Written `relayPriceCents` in code.

Lives in: `api/src/edition/edition-settings.core.ts`, `domain/amount-due.core.ts`

Invariants: `api/src/edition/INVARIANTS.md`

## Replay

A finished edition's race screen shown again at an instant a visitor picks
with a cursor, from the race start to its end. It reads the final data, so a
correction made after the race shows from the start.

Lives in: `site/src/routes/archived-race.core.ts`

## Runner

A person entered in one edition. The runners of one edition are its roster.

Lives in: `api/src/runner/`

Invariants: `api/src/runner/INVARIANTS.md`

## Runner status

Whether a runner is in the race, a finisher once the race is over, or out
(did not finish, did not start), and which loop the answer refers to.

Lives in: `domain/standings.core.ts`

Invariants: `domain/INVARIANTS.md`

## Seat

A place in the edition's field, solo or relay, held by a shotgun request. A
seat is held while it waits for payment, confirmed once paid, and lost when its
payment deadline passes.

Lives in: `domain/seat-allocation.core.ts`

Invariants: `api/src/registration/INVARIANTS.md`

Not to be confused with: a bib, which a runner receives only when the seat is
confirmed.

## Self-punch

A punch recorded from a phone by the runner, a member of the runner's relay
team, or an organiser. On a relay team's bib it also records which member ran
the loop.

Lives in: `api/src/punch/`

Invariants: `api/src/punch/INVARIANTS.md`

## Shotgun request

One click on "Mon dossard" once the shotgun opens. It is recorded with the
server time and ranked on read, by that time and then by its id. A signed-out
click is an unclaimed request until an account claims it with its claim token.

Lives in: `api/src/registration/`

Invariants: `api/src/registration/INVARIANTS.md`

## Seen value

What a person had on the screen of the field a change touches, sent with the change: a
field of an edition, of its settings or of a runner profile. The server refuses the
change when the stored value is neither the one seen nor the one asked for. A relay
price counts as seen or asked for as it is stored, and as a team pays it.

Lives in: `../../packages/shared/persistence/database/seen-change.core.ts`,
`site/src/lib/changed-fields.utils.ts`

Invariants: `api/src/edition/INVARIANTS.md`

## Slug

The lower-case identifier an edition or a runner is addressed by.

Lives in: `api/src/edition/` for the edition slug, `domain/runner-slug.core.ts` for the
runner slug

Invariants: `api/src/edition/INVARIANTS.md`

## Standings

The whole field, ranked, at one moment. The API computes them for the present moment, and
the replay computes them for the cursor instant, with the same rules.

Lives in: `domain/standings.core.ts`, `api/src/ranking/`

## Station

A named point on the track, at a distance from the start, that the edition
settings list. Organisers record runners passing it.

Lives in: `api/src/edition/`

## Station passage

The record that one runner passed one station during one loop. It does not
count toward the standings, it locates the runner on the track.

Lives in: `api/src/passage/`

Invariants: `api/src/passage/INVARIANTS.md`

Not to be confused with: a punch, which closes a loop at the finish.

## Sunrise and sunset

The two daylight markers stored on the edition and shown against the loops.

Lives in: `api/src/helpers/sun/`

Invariants: `api/src/helpers/sun/INVARIANTS.md`

## Team

A relay team: a captain who clicked for it, and members who joined through its
code, up to the edition's relay team size. The team holds one relay seat and one
bib.

Lives in: `api/src/registration/`

Invariants: `api/src/registration/INVARIANTS.md`

## Unclaimed request

A shotgun request clicked signed out, with no account yet. It holds its seat or
its waitlist place from the click, and is lost at its claim deadline. The
participant claim, the payment reference and the relay team are created when
an account claims it. A browser keeps every live one it made and reads their status by token.

Lives in: `api/src/registration/shotgun-claim.service.ts`

Invariants: `api/src/registration/INVARIANTS.md`

Not to be confused with: a withdrawn request, which an account gave up.

## VAPID key pair

The one key pair the API signs every Web Push with. It is made on first use
and kept in the database, since a new pair would cut off every subscribed
device.

Lives in: `api/src/notifications/`

Invariants: `api/src/notifications/INVARIANTS.md`

## Void

Marking a punch as no longer counting, while keeping the row.

Lives in: `api/src/punch/`

Invariants: `api/src/punch/INVARIANTS.md`

## Waitlist

The shotgun requests ranked past the seats of their kind. The first one takes
the next seat freed by an expiry, a withdrawal or a raised seat count.

Lives in: `domain/seat-allocation.core.ts`

Invariants: `api/src/registration/INVARIANTS.md`

## Waiver

The rules and release of liability a participant accepts for an edition. The
acceptance keeps the text version and its SHA-256, so the site can tell what
exactly each person accepted.

Lives in: `api/src/registration/waiver-text.core.ts`

Invariants: `api/src/registration/INVARIANTS.md`

## Words we do not use

- **Race** for a specific event. One running is an **edition**; `race` is the
  general word, and survives only in `RaceEdition` and in the punch rejection
  reasons `race-not-started` and `race-finished`.
- **Lap** for the unit of the race. The unit is a **loop**. The word `lap`
  survives in `fastestLap` and in the per-loop CSV export, which is a known
  split rather than a distinction.
- **Boucle**, **dossard**, **orga**, **pointage**. Write **loop**, **bib**,
  **organiser** and **punch**. French belongs in `fr.json`, not in an
  identifier.
- **Scan**, **checkpoint**, **chip read**, **timing**. The record is a
  **punch**, and the act is punching.
- **Delete a punch**. A punch is **voided**, which keeps the row and stops it
  counting.
- **Eliminated**, **dropped**, **abandoned**. The state is **did not finish**
  on the back end, and the front end says **out** to the reader.
- **Leaderboard** on the back end. The ranked field is the **standings**;
  `Leaderboard` is the name of the front-end component that draws it.
- **Athlete**, **participant**, **competitor**, **user**. A person entered in
  an edition is a **runner**. A person signed in is an **account**, and one
  allowed into the admin screen is an **organiser**.
- **Admin session**, **PIN**. The admin PIN is gone. A signed-in person holds
  an **account session**, and the admin screens check that the account is an
  **organiser**.
- **Name** and **id** for a runner. The two fields are **displayName**, what a
  reader sees, and **slug**, what a URL and a foreign reference carry.
- **Interval** on its own for the race cadence. The column is
  `intervalMinutes`, and the moment it produces is an **hourly top**.
- **Trace** for the course. The uploaded file is the **GPX**, and what it
  yields is the **track**.
