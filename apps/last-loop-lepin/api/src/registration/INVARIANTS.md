# Invariants of last-loop-lepin, in `api/src/registration`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Shotgun request

- A click before the opening is refused, with the opening time.
Held by: `registration.controller.test.ts` › refuses a click before the opening and says when it opens

- One person takes one place per edition, solo or in a team, even when two clicks arrive at once.
Held by: `registration.controller.test.ts` › refuses the second of two clicks one person sends at once

- A runner whose place ended, by its deadline, a withdrawal or a refund, may click again and ranks from the new click. A runner with a bib may not.
Held by: `shotgun-claim.service.test.ts` › ranks the click of a runner whose place ended from its own time, and refuses a runner with a bib

- A signed-in click is refused as needing a licence when the edition asks for one and the profile has none.
Held by: `registration.controller.test.ts` › refuses a click with licence-required when the switch is on and the number is empty

- A signed-out click is recorded with the server time, holds its seat or waitlist place from that time, and is answered with a claim token.
Held by: `shotgun-claim.service.test.ts` › takes a signed-out click, holds its seat from the click and answers its claim token

- A signed-out click before the opening is refused, with the opening time.
Held by: `shotgun-claim.service.test.ts` › refuses a signed-out click before the opening, with the opening time

- 100 clicks at once are each recorded, and ranked by request time then id.
Held by: `test/race-scenarios/shotgun-2027.test.ts` › records every click once, seats exactly 50 and ranks the rest by time then id

- The shotgun opening is pushed once to the devices that asked for it.
Held by: `registration-sweep.service.test.ts` › announces the opening once to the devices that asked, during the hour after it

## Unclaimed request

- A claimed click keeps its rank, and its 72 hours count from the click.
Held by: `shotgun-claim.service.test.ts` › moves a claimed click to the account, with its rank and the 72 hours from the click

- A click claimed later never bumps a runner already shown "seat won".
Held by: `shotgun-claim.service.test.ts` › keeps the seat a signed-out winner holds when the click is claimed, and never bumps a later winner

- Of two clicks of one account that rank alike, the account keeps the older, in whichever order it claims them.
Held by: `shotgun-claim.service.test.ts` › keeps the oldest click of an account that claims two tokens, with $order

- One account claiming two tokens at once keeps one click.
Held by: `shotgun-claim.service.test.ts` › keeps one click for an account that claims two tokens at once

- One account claiming two clicks at once while it holds a signed-in click keeps exactly one request; the others are withdrawn.
Held by: `shotgun-claim.service.test.ts` › keeps one request for an account that claims two clicks at once while it holds a signed-in click

- Of two places of one account, the account keeps a paid place, then a live relay membership, then a held seat before a waitlist place. A place that ended always gives way.
Held by: `shotgun-claim.core.test.ts` › always keeps a paid place and a live relay membership

- A relay click on the waiting list never drops a held solo seat of the same account.
Held by: `shotgun-claim.service.test.ts` › keeps a held solo seat over an older relay click on the waiting list

- A place an account drops at a claim keeps no relay team and no payment reference, unless another runner's claim still points at it.
Held by: `shotgun-claim.service.test.ts` › keeps no team and no reference on a relay click an account drops for a held solo seat

- A runner who joins a relay team while its captain's claim drops it is refused.
Held by: `shotgun-claim.service.test.ts` › refuses a runner who joins a relay team while the claim of its captain drops that team

- A relay team a runner joined before its captain's claim drops it stays, under its join code.
Held by: `shotgun-claim.service.test.ts` › keeps the relay team a runner joined before the claim of its captain drops it

- A paid or refunded place the account drops when it clicks again stays, for its money history.
Held by: `shotgun-claim.service.test.ts` › keeps a place $ending for its money history when the account clicks again

- An account whose place ended and that claims two clicks at once keeps one live place.
Held by: `shotgun-claim.service.test.ts` › keeps one live place for an account whose place ended when it claims two clicks at once

- An account whose place ended and that clicks twice at once, signed in, gets one new place and one refusal.
Held by: `shotgun-claim.service.test.ts` › answers one signed-in click and refuses the other when an account whose place ended clicks twice at once

- A browser claims every click it kept, in any order, and the account keeps the best of them.
Held by: `shotgun-claim.service.test.ts` › claims every click a browser kept in two tabs and keeps the best of them

- Anyone holding a click's token reads its live status; a forged token, an unknown click and a claimed click are left out.
Held by: `shotgun-claim.service.test.ts` › reads the live status of a signed-out click by its token

- One lookup reads at most 10 clicks.
Held by: `shotgun-claim.service.test.ts` › reads at most 10 clicks in one lookup

- A browser forgets only the clicks a lookup sent and the server no longer answers, and keeps a click another tab stored meanwhile.
Held by: `site/src/lib/unclaimed-request.utils.test.ts` › keeps a click another tab stored between the read of a lookup and its answer

- The relay team of a signed-out click is created at the claim, under the name given at the click.
Held by: `shotgun-claim.service.test.ts` › creates the relay team at the claim, under the team name of the click

- A claimed click is not declared transferred until the runner details are complete.
Held by: `shotgun-claim.service.test.ts` › refuses the transfer declaration of a claimed click until the runner details are complete

- A claimed click is not declared transferred without the licence the edition asks for.
Held by: `shotgun-claim.service.test.ts` › refuses the transfer declaration of a claimed click without the licence the edition asks for

- An organiser holding the money marks a claimed click paid whatever its runner details.
Held by: `shotgun-claim.service.test.ts` › lets an organiser holding the money mark a claimed click paid whatever the runner details

- An unclaimed click cannot be marked paid.
Held by: `shotgun-claim.service.test.ts` › shows an unclaimed click to the organisers with no name, and refuses to mark it paid

## Claim deadline

- A click nobody claims is lost and deleted at its claim deadline, 10 minutes after the click, and its seat goes to the next in line with the seat-won push.
Held by: `shotgun-claim.service.test.ts` › loses a click nobody claims at its deadline and pushes its seat to the next in line

- The sweep loses an unclaimed click at its claim deadline, whether it holds a seat, waits or was withdrawn.
Held by: `domain/seat-allocation.core.test.ts` › loses an unclaimed click at its claim deadline, holding, waitlisted or withdrawn, and hands its seat on

- The sweep never deletes a click an account claimed after the sweep read it.
Held by: `shotgun-claim.service.test.ts` › never deletes a click claimed between the read and the delete of the sweep

- A claim past the claim deadline is refused even before the sweep runs.
Held by: `shotgun-claim.service.test.ts` › refuses a claim one millisecond past the deadline the sweep has not reached yet

## Claim token

- A claim needs a signed-in account and the click's own token; a forged token, an unknown click and a click another account claimed are refused.
Held by: `shotgun-claim.service.test.ts` › refuses a forged token, an unknown request and a click another account claimed

- One token is claimed by one account, even when two accounts send it at once.
Held by: `shotgun-claim.service.test.ts` › claims one token once when two accounts send it at once

## Seat

- The first requests of each kind hold the seats, a paid request always keeps its seat, and withdrawn, refunded and expired requests hold none.
Held by: `domain/seat-allocation.core.test.ts` › keeps a paid request confirmed even past the seat count, and counts it against the seats

- The public sees the seats left of each kind: its seat count less its holding and confirmed requests, never below zero.
Held by: `domain/seat-allocation.core.test.ts` › takes a seat off its own kind for each holding or paid request

- A winner's 72 hours start at the click; a seat freed or added later starts its new holder's 72 hours when it is handed over, never earlier.
Held by: `domain/seat-allocation.core.test.ts` › seats raised after expiries give the waitlist a fresh deadline, not one already passed

- An unpaid seat expires at its deadline and goes to the first on the waitlist.
Held by: `registration-sweep.service.test.ts` › moves an unpaid seat to the first on the waitlist at the deadline, with a fresh 72 hours

- A seat a withdrawal frees goes to the first on the waitlist at the withdrawal, and no later sweep moves that runner's deadline.
Held by: `registration-sweep.service.test.ts` › keeps the deadline a withdrawal gave the runner it promoted, through every later sweep

- A seat an organiser's withdrawal or refund frees goes to the first on the waitlist at once.
Held by: `admin-registration.controller.test.ts` › hands the seat to the first on the waitlist at once when an organiser marks a seat %s

- A seat a raised seat count adds goes to the first on the waitlist at once.
Held by: `admin-registration.controller.test.ts` › hands the new seats over at once when an organiser raises the seat count

- A withdrawal is refused while its edition is being deleted, and leaves the entry as it was.
Held by: `admin-registration.controller.test.ts` › refuses a withdrawal while its edition is being deleted, and gives the seat to nobody

- A withdrawal is refused once its edition is deleted, whoever asks, and leaves the entry as it was.
Held by: `admin-registration.controller.test.ts` › refuses a withdrawal %s asks for once the edition is deleted, keeps the entry and gives its seat to nobody

- A click sent while its edition is being deleted is refused, signed in or not, and nothing of it is recorded.
Held by: `registration.controller.test.ts` › refuses a %s click while its edition is being deleted, and records nothing

- Clicks of one edition never wait on each other.
Held by: `registration.controller.test.ts` › answers a click while another click of the edition is still being written

- A seat is given only while its edition is kept from being deleted, and its runner is told after the seat is written.
Held by: `admin-registration.controller.test.ts` › gives a freed seat to nobody while its edition is being deleted

- A refund is recorded once its edition is deleted, and no seat of a deleted edition is handed over.
Held by: `admin-registration.controller.test.ts` › records a refund once the edition is deleted, and gives its seat to nobody

- An unpaid entry of a deleted edition is read as waiting, with no seat and no deadline, by the organisers and by its runner.
Held by: `admin-registration.controller.test.ts` › shows no seat of a deleted edition, to the organiser or to the runner, at every read

- A transfer is not declared once its edition is deleted.
Held by: `admin-registration.controller.test.ts` › refuses a declared transfer once the edition is deleted, and names the edition

- A handover racing the sweep promotes the next runner once and pushes the seat once, and the deadline stays the one the first handover gave.
Held by: `registration-sweep.service.test.ts` › promotes the next runner once and pushes once when a withdrawal hands its seat over while the sweep runs

- A handover never starts the holding of a request that was withdrawn, refunded, paid or expired after it read the waitlist.
Held by: `registration-sweep.service.test.ts` › never starts the holding of a request $closure after the handover read it as first on the waitlist

- A handover reads the seat count again just before it starts a holding; a save that lands after that read is undone by the next sweep, which releases the holding.
Held by: `registration-sweep.service.test.ts` › starts no seat that a settings save took away before the handover read the seat count again, and releases at the next sweep a seat a save took away after that read

- A handover that fails after the organiser's change is reported and never fails that change; the next sweep hands the seat over.
Held by: `admin-registration.controller.test.ts` › answers the refund when handing the seat over fails, reports it, and leaves the handover to the sweep

- An expired seat cannot be marked paid; the organiser refunds it instead.
Held by: `admin-registration.controller.test.ts` › refuses to mark paid a seat whose deadline passed, and lets the organiser refund it

- A bib cannot be marked paid while the price of its kind is unset.
Held by: `admin-registration.controller.test.ts` › refuses to mark a bib paid while its price is unset, and tags it for the payment alert

- A mark-paid and an expiry racing on one seat leave exactly one outcome.
Held by: `registration-sweep.service.test.ts` › lets one of a mark-paid and an expiry racing on one seat win, never both

- A bib is confirmed by payment alone, for a relay as well, and creates the runner with the lowest free bib of its kind.
Held by: `admin-registration.controller.test.ts` › confirms a relay on payment alone and shows how many members signed

- A paid request keeps the amount it was paid at, whatever price the organisers set later.
Held by: `admin-registration.controller.test.ts` › keeps the amount a runner paid on the receipt after the organisers change the price

- Two "Payé" taps at once on one request give it exactly one runner.
Held by: `admin-registration.controller.test.ts` › gives two simultaneous "Payé" taps on one request exactly one runner

- A withdrawal racing a "Payé" tap never leaves a withdrawn request with a runner on the roster.
Held by: `admin-registration.controller.test.ts` › never leaves a withdrawn request with a runner on the roster when a withdrawal races a "Payé" tap

- A bib whose runner has a punch or a station passage is neither withdrawn nor refunded; the organisers correct the race first.
Held by: `admin-registration.controller.test.ts` › refuses to withdraw or refund a runner who already has a punch or a passage, and keeps the bib

- A bib whose runner the organisers recorded as did-not-finish is not refunded, because the organisers decided something about that runner's race.
Held by: `admin-registration.controller.test.ts` › refuses to refund a runner the organisers recorded as did-not-finish, and keeps the bib

- A refund racing a punch of its runner never leaves the punch on a deleted runner. The punch that lands first keeps the runner and the bib.
Held by: `admin-registration.controller.test.ts` › keeps the runner and his punch when a refund races a punch of that runner

- A refund racing a station passage of its runner never leaves the passage on a deleted runner. The passage that lands first keeps the runner and the bib.
Held by: `admin-registration.controller.test.ts` › keeps the runner and his passage when a refund races a station passage of that runner

- A refund racing a did-not-finish of its runner never leaves the did-not-finish on a deleted runner. The did-not-finish that lands first keeps the runner and the bib.
Held by: `admin-registration.controller.test.ts` › keeps the runner and his did-not-finish when a refund races a did-not-finish of that runner

- A runner whose bib was refunded can no longer be punched or recorded at a station.
Held by: `admin-registration.controller.test.ts` › refuses a punch or a passage on a runner whose bib was refunded

- A runner whose bib was refunded can no longer be recorded as did-not-finish.
Held by: `admin-registration.controller.test.ts` › refuses a did-not-finish on a runner whose bib was refunded

- A holder gets one payment reminder push 24 hours before the deadline.
Held by: `registration-sweep.service.test.ts` › pushes the seat to the runner it passes to, and the payment reminder once, 24 hours before the deadline

- A bib confirmation is pushed once to the devices of the runner, however many times the bib is marked paid.
Held by: `admin-registration.controller.test.ts` › pushes the bib confirmation once to the devices of the runner, however many times it is marked paid

## Waitlist

- The first on the waitlist takes a seat freed by an expired deadline, with a fresh 72 hours to pay.
Held by: `registration-sweep.service.test.ts` › moves an unpaid seat to the first on the waitlist at the deadline, with a fresh 72 hours

- A waitlisted runner reads their place on the waiting list of their kind, never their overall rank.
Held by: `domain/seat-allocation.core.test.ts` › counts Lou fourth on the waiting list behind Eli, Fay and Gil, not seventh overall

- The runner a freed seat passes to gets a seat-won push.
Held by: `registration-sweep.service.test.ts` › pushes the seat to the runner it passes to, and the payment reminder once, 24 hours before the deadline

## Payment reference

- No two accounts share a reference.
Held by: `test/race-scenarios/shotgun-2027.test.ts` › records every click once, seats exactly 50 and ranks the rest by time then id

- An account keeps one reference and one stored request through any number of clicks, claims and withdrawals, except a paid or refunded place, which stays.
Held by: `shotgun-claim.service.test.ts` › lets a runner whose place ended click and claim again, under one reference and one stored request

- A reference is drawn when a click is claimed, never at a signed-out click.
Held by: `shotgun-claim.service.test.ts` › draws the payment reference at the claim, never at a signed-out click

- The payment method seam gives a transfer the amount, IBAN, reference, Wero number and deadline from the edition's payee details.
Held by: `payment-method.core.test.ts` › gives a transfer the amount, the IBAN, the reference, the Wero number and the deadline

## Team

- A team never holds more members than the edition's team size, even when they join at once.
Held by: `registration.controller.test.ts` › lets members join a relay through its code, and refuses a 5th join on a team of 4

## Waiver

- Every waiver version a runner accepted stays word for word, and each acceptance keeps the version and its hash.
Held by: `waiver-text.core.test.ts` › keeps every version a runner accepted, word for word
