# A deleted edition takes no write, and a runner is told what was refused

## Who it is for

The runners of the race, and the organisers when one of them deletes an edition the others still use. A payment, a click or a new runner can reach an edition while it is being deleted, and leave a row of an edition that is gone. A runner who changes a profile from two devices loses one change without a word. After this change nothing is written to a deleted edition, and each refusal is said on the page.

The smallest change that meets it: each write that needs the edition keeps it from being deleted until the write is done, and the profile form sends what its author saw.

Two organisers who change one edition or its settings are the subject of [An action made offline fails at once, and says so](../../../meta/offline-writes-fail-at-once/spec/spec.md), behaviours G14 to G24. Its merge, its refusals and its sentences hold here. This document says only what is added to it.

## Evidence

- `createRunner` never read the edition. A test added a runner to an edition being deleted: it answered success and the runner stayed (measured on 2026-12-27).
- Production holds 6 runners of `lepin-2026-test`, an edition that is gone (measured on 2026-12-27). How they got there is unknown.
- Two organisers who both emptied the relay team price: the second was refused, though both asked for the same thing (measured by a test on the merge of G18, 2026-12-27).

## Behaviours

The tests of behaviours 1 to 3 run both writes against a real Postgres.

| # | What happens | Test |
| --- | --- | --- |
| 1 | An edition is being deleted, and a start or a new runner reaches it. The edition is deleted, the write is refused as "not found" and nothing of it is kept | refuses %s that reaches an edition being deleted, and keeps nothing, in `edition.service.test.ts` |
| 2 | Someone writes to an entry, a team, a waiver or a claim of a deleted edition, at the same moment or later. The write is refused as "not found" and nothing of it is recorded | refuses $write and writes nothing, in `deleted-edition.controller.test.ts` |
| 2b | A refund is the one exception. It is recorded, and no expiry, release, lost click, seat or notification follows it | records a refund and touches no other entry, whatever the handover would do, in `deleted-edition.controller.test.ts` |
| 3 | A registration is marked as paid and the edition is deleted right after. The payment is answered as saved, no bib is announced and no runner is left | answers a saved payment when its runner is deleted before the bib is announced, and keeps no runner when an edition is deleted while a seat of it is being marked paid, in `admin-registration.controller.test.ts` |
| 4 | Clicks of one edition never wait on each other | answers a click while another click of the edition is still being written, in `registration.controller.test.ts` |
| 5 | The unpaid entries of a deleted edition read as waiting, with no seat and no deadline, on every screen and in every answer | shows no seat of a deleted edition, to the organiser or to the runner, at every read, in `admin-registration.controller.test.ts` |
| 6 | A page already open reads the place again when a change is refused because the edition is gone. The payment, its deadline and the IBAN leave the screen, and the refusal stays | shows in $locale a place waiting, with no payment to make, once the runner $act on a deleted edition, in `PaymentPage.test.tsx`, and after a change refused with %s, reads the place again: %s, in `query-client.setup.test.ts` |
| 7 | A runner sent for an edition that never existed gets a 404 | returns 404 when the edition of the new runner is gone, in `runner.controller.test.ts` |
| 8 | Every name the runner form accepts gives a runner. Its slug holds 64 characters at most, reads `runner` for a name of emoji, and takes a counter when another runner of the edition holds it. Two runners of one name are both accepted, the second as `dora-2` | accepts every name the form accepts, each under a valid slug of its own, in `runner.controller.test.ts` |
| 9 | The profile form sends only the details its author changed, and the server keeps the others | sends only the detail its runner filled in, in `RunnerProfileForm.test.tsx`, and keeps the profile fields a change does not name, in `registration.controller.test.ts` |
| 10 | Two devices change one detail of a profile. The first change is kept, the second is refused whole, and a second press replaces it. Both are accepted when they ask for the same value | refuses the second of two changes of one detail, and takes it once its author saw the first, and refuses the second of two changes of one detail sent at once, and keeps the first, in `registration.controller.test.ts` |
| 11 | The refusal of behaviour 10 names the label and the stored value of the detail, cut to 20 characters at most and never inside a character, a family emoji or a flag included. A browser without `Intl.Segmenter` may cut a family emoji or a flag between its parts. With several details it names the first and counts the others. It holds in two lines at 375 px in every locale | holds in two lines at 375 pixels in %s, whatever was refused, and keeps %s whole or leaves it out, in `stored-values.utils.test.ts` |
| 12 | A refused profile asks for no place, and what was typed stays in the form. When the new value cannot be read, the page says so | the "a profile changed meanwhile on another device" tests of `TeamJoinForm.test.tsx` |
| 13 | The profile form stays open once another device completed the profile | keeps the refused profile and what was typed once another device completed it, in `ShotgunPage.test.tsx` |
| 14 | The profile form, the seat form and the team form name a lost session and a lost network, in the sentences the application already has | names a lost session and a lost network, in `registration-status.core.test.ts`, and the "a profile saved before a refused place" tests of `TeamJoinForm.test.tsx` |
| 14b | Signing the waiver, declaring a transfer and withdrawing on the runner's pages, and marking a payment, a refund or a withdrawal on the admin page, name them too | says beside « Signer » that the waiver was not signed, until the next try, in `offline-writes.test.tsx`, and says that a refund was not marked, until the next try, in `RegistrationsPanel.test.tsx` |
| 14c | A refused save of the registration settings names a lost session, a lost right, a lost network or a deleted edition. The sentence goes once a setting changes, and the same sentence said for another action stays | names %s, and forgets the refusal of a save, and nothing else, in `admin-errors.core.test.ts` |
| 15 | The payment, confirmation, team and receipt pages always say something once their reads have answered: no edition is open, or why the read failed. A second read that fails leaves the page as it was | the "a runner page with no place to show" tests of `missing-place.test.tsx` |
| 16 | Two organisers both empty the relay team price, and neither is refused. An organiser who empties a price another one changed is still refused | takes a relay team price two organisers both emptied, and refuses to empty a relay team price another organiser changed, in `edition-settings.core.test.ts` |
| 17 | On a runner's page with several actions, only the refusal of the last one tried shows, and it goes as soon as another is pressed. An action that asks a question first counts once it is confirmed. This holds between the transfer, the waiver, the withdrawal and the alerts, between a click to claim, the bib, the runner details and the alerts, between the ways to sign in, and between a follow, the alerts and a punch, in the sheet, in the dialog and on the live page once they close. Alerts refused from the follow sheet are said on the live page once it is closed, even when the answer comes after. So is a refused punch once its dialog is closed, because the runner would believe the loop is punched. A lost connection reads "Punch interrupted. Try again." there. A failure of the server without a known reason reads the same, in the dialog too, and never says that the runner is not registered. While the sheet or the dialog is open, it alone says these two | shows in $locale the refusal of the last action tried alone, gone as soon as another is pressed, and still says that the transfer was refused when the runner cancels a withdrawal meanwhile, in `PaymentPage.test.tsx`, shows in $locale the refusal of the last action alone, between a click to claim and the details, in `ShotgunPage.test.tsx`, shows in $locale the refusal of the last way to sign in alone, and shows in $locale one refusal between Google, the password and the reset link, in every order, in `SignInPanel.test.tsx`, says the latest failure alone on the live page once the follow sheet is closed, says once on the live page that the alerts failed when the sheet closed before the answer, says once on the live page that a punch failed when its dialog closed before the answer, drops the refusal of a follow once a runner punches, and not when the question opens, and shows the latest failure alone between the alerts and the other action of $page, in `offline-writes.test.tsx` |
| 18 | The initials of a runner are whole characters, as a person sees them. Two emoji are wider than the round mark, so the first stands alone. A digit in its box, such as 1️⃣, is an emoji, and a plain digit is not. A browser without `Intl.Segmenter` cuts a family emoji or a flag between its parts | takes whole characters, as a person sees them, from %s, in `initials.utils.test.ts` |
| 19 | The labels of the payment settings stay clear of the focus ring with a refusal on screen, at 375 px too. With a wrong link and a wrong price or IBAN at once, the labels lose these 2 px in a window under 576 px high, and keep them above. While the race waits for its finish and « Verrouiller » is refused, the refusal of the link would end at 439 px at 375 x 553, under « Enregistrer », which starts at 437. Without them it ends at 435 | keeps the labels of the payment settings clear of the focus ring, a refusal included, in `screens-fit-safari.test.tsx` |
| 19b | A detail changed meanwhile takes two lines at 375 px. On the page of a click to claim, the list of the clicks gives the room that is missing, down to 48 px, and scrolls to its end with nothing drawn over it. With one to three expired clicks and bibs left, the button of the bib stays above the bar, on every screen the app has to fit. Once the bibs are all taken, the refusal hides no more of the waiting list button than the screen hid before it. The page does not scroll. On the page of a place with a click to claim, the page is no longer than before the refusal | takes the room of a detail changed meanwhile in $form from the list of the clicks, and from it alone, in `ShotgunPage.test.tsx` |

20. An edition that is gone reads "This edition no longer exists.", where it read "This edition does not exist.". The tab of the organisers reads "Access" in English.

## Data shapes

No table or column changes.

Every field becomes optional in the body of `PUT /api/me/profile`, and a field left out keeps its saved value. The body takes an optional `seen`, an object holding, for each changed detail, the value its author had on the screen. A detail whose stored value is neither the one seen nor the one asked for is refused with `409 { "error": "change-conflict", "fields": ["phone"] }`, and nothing of the change is written. A request without `seen` is not compared, so a page opened before the deployment still replaces what it finds. The name and the shape are those of Pragma.

`POST /api/admin/runners` no longer takes `slug`, because the server makes it from the name. A page opened before the deployment still sends it, and it is ignored. The route gains the answer `404 { "error": "edition-not-found" }`, the one the edition routes already give.

## Success figure

The number of runners whose edition is gone stays at 6, the count of 2026-12-27:

`SELECT count(*) FROM runners r WHERE NOT EXISTS (SELECT 1 FROM editions e WHERE e.slug = r.edition_slug)`

No report of a lost change exists, so this guards against one. It repairs nothing a person complained about.

## Out of scope

- The 6 runners already left behind. Deleting them is a production write. No list of editions names theirs, so no screen should show them (inferred).
- The rows of registrations and seat requests of a deleted edition. The deletion clears the runners, the passages and the punches only, before and after this change.

## Decided after the go

| Decision | Why |
| --- | --- |
| Two organisers who change one edition or its settings keep the merge, the payload and the sentences of behaviours G18 to G24, and the ones first written here are gone | That merge reached production meanwhile, and it takes each station and each organiser as a part of its own. One application keeps one mechanism |
| Every write to an entry, a team, a waiver or a claim is refused once its edition is deleted | The writes were guarded one at a time as someone found them, and each review found another one. A payment left a runner of an edition that is gone, and a withdrawal gave its seat to the first runner waiting |
| A repository write takes the kept edition as its argument, and only the lock returns one, inside a transaction | The compiler refuses a write whose caller has not taken the lock |
| What needs the edition to exist (the writes of behaviour 2 and a new runner) reads it with `FOR KEY SHARE` | Two `FOR KEY SHARE` do not conflict, so the clicks of one second do not either, and the lock conflicts with a deletion. Aurora DSQL has no `FOR SHARE`, takes no lock and compares at commit: the later of the two fails with `OC000`, and the database client runs it again ([concurrency control](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html), read on 2026-12-27) |
| The edition is taken first, then the entry, then the runner | One order leaves no two writes waiting on each other |
| A refund is still recorded once its edition is deleted, and nothing follows it | The organiser has sent the money back, so the record has to say it |
| Each write of a handover (a lost click, an expiry, a release, a seat) has one short transaction of its own. The notification leaves after it | A deletion could land between the read of the edition and the write. One transaction for each holds one entry at a time, so two of them cannot block each other |
| The seats of an edition are counted only while the edition exists. A paid entry of a deleted edition stays confirmed | The settings outlive the edition, so a waiting runner read as holding a seat with a deadline that moved at each read. A paid entry has to stay refundable |
| The place is read again where every refused change passes, not in each page | A page added later does the same with nothing to remember |
| Two runners of one name are both accepted, where the second was refused before | The server already counts namesakes for paid registrations |
| A profile refused in the seat or team form asks for no place | The runner reads the refusal before the place is taken |
| After a refusal the page reads the profile again and names the stored value in the sentence, with the typed one left in its field | The person compares the two, and one more press decides |
| The refusal of several details names the first label and counts the others, without a value | A sentence that names each value grows with their number. The cost is that a second press replaces values its author has not read |
| The profile reads "Déjà modifié" in French, where an edition reads "Changé entre-temps" | The longer wording leaves no room for a value beside "Téléphone du contact d'urgence" in two lines at 375 px |
| A relay team price is compared as it is stored when one side empties it, and as a team pays it otherwise | An empty price means the bib price, so two organisers who both emptied it read as asking for two different prices |
| The tab of the organisers reads "Access" in English | "Organisers" is wider than its tab at 320 px. The tab lists who may open the admin screens, and the vocabulary keeps "organiser" as the only word for the person |
| A refused declaration of the transfer is said at the foot of the page while the tab of the rules is open | A refused signature already was. The refusal of the last action stays in sight on either tab |
