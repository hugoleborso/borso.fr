# Invariants of last-loop-lepin, in `api/src/registration`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Shotgun request

- A click before the opening is refused, with the opening time.
Held by: `registration.controller.test.ts` › refuses a click before the opening and says when it opens

- One person takes one place per edition, solo or in a team, even when two clicks arrive at once.
Held by: `registration.controller.test.ts` › refuses the second of two clicks one person sends at once

- A click is refused as needing a licence when the edition asks for a licence or PPS number and the profile has none.
Held by: `registration.controller.test.ts` › refuses a click with licence-required when the switch is on and the number is empty

- 100 clicks at once are each recorded, and ranked by request time then id.
Held by: `test/race-scenarios/shotgun-2027.test.ts` › records every click once, seats exactly 50 and ranks the rest by time then id

- The shotgun opening is pushed once to the devices that asked for it.
Held by: `registration-sweep.service.test.ts` › announces the opening once to the devices that asked, during the hour after it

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

- No two requests share a reference.
Held by: `test/race-scenarios/shotgun-2027.test.ts` › records every click once, seats exactly 50 and ranks the rest by time then id

- The payment method seam gives a transfer the amount, IBAN, reference, Wero number and deadline from the edition's payee details.
Held by: `payment-method.core.test.ts` › gives a transfer the amount, the IBAN, the reference, the Wero number and the deadline

## Team

- A team never holds more members than the edition's team size, even when they join at once.
Held by: `registration.controller.test.ts` › lets members join a relay through its code, and refuses a 5th join on a team of 4

## Waiver

- Every waiver version a runner accepted stays word for word, and each acceptance keeps the version and its hash.
Held by: `waiver-text.core.test.ts` › keeps every version a runner accepted, word for word
