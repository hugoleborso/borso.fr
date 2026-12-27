# Two organisers change one edition, and neither is told a lost change was saved

## Who it is for

The organisers of the race, when two of them have the admin page open. Today one can delete an edition while the other starts it, and both read that it worked. After this change the second one is told what happened.

The smallest change that meets it: each write that depends on the state of an edition claims the edition row in its own transaction, and answers a refusal when the claim finds nothing. The admin form says the refusal.

## Evidence

- `transitionEditionStatus`, `replaceSetupEdition` and `removeSetupEdition` read the edition, then wrote it in a later statement that never checked the state again (read in `edition.service.ts` on `main`, 2026-12-27).
- `createRunner` never read the edition. A test added a runner to an edition being deleted: it answered success and the runner stayed (measured on 2026-12-27).
- Production holds 6 runners of `lepin-2026-test`, an edition that is gone (measured on 2026-12-27). How they got there is unknown.

## Behaviours

Every test of the table runs both writes against a real Postgres, and holds the first one on a lock until the second one waits or answers. `edition.service.test.ts` holds behaviours 1 to 5.

| # | Two organisers act at once | What happens | Test |
| --- | --- | --- | --- |
| 1 | One deletes the edition, the other starts it | The edition is deleted. The start is refused as "not found" | refuses to start an edition while it is being deleted |
| 2 | One starts the edition, the other deletes it | The edition is live. The deletion is refused as "already started" | refuses to delete an edition while it is being started |
| 3 | One starts the edition, the other changes its name, times or track | The edition is live with its old values. The change is refused as "already started" | refuses to replace an edition while it is being started |
| 4 | One uploads a track, the other renames the edition, from pages opened before either change | Both changes are kept, in either order | keeps the track of one organiser and the rename of another when the track or the rename arrives first |
| 4b | One moves the start later, the other moves the end earlier, and the two together end before they start | The first change is kept. The second is refused as "ends before start" | refuses the end of one organiser once it falls before the start another moved |
| 5 | One deletes the edition, the other adds a runner to it | The edition is deleted and no runner is left. The runner is refused as "not found" | refuses a runner added to an edition being deleted, and keeps no runner |
| 6 | One deletes the edition, the other marks a registration of it as paid | The edition is deleted and no runner is left. The payment is refused as "not found" | the payment tests of `admin-registration.controller.test.ts` |
| 6a | One deletes the edition, the other, organiser or runner, withdraws an entry of it, at the same moment or later | The edition is deleted and the entry stays as it was. The withdrawal is refused as "not found", and no waiting runner gets the seat | the withdrawal tests of `admin-registration.controller.test.ts` |
| 6c | One deletes the edition, a runner clicks for a seat of it, signed in or not | The edition is deleted. The click is refused as "not found" and nothing of it is recorded | refuses a %s click while its edition is being deleted, and records nothing, in `registration.controller.test.ts` |
| 6d | One deletes the edition, another write frees a seat of it | The edition is deleted. The waiting runner gets no seat and no notification | gives a freed seat to nobody while its edition is being deleted, in `admin-registration.controller.test.ts` |
| 6b | One marks a registration as paid, the other deletes the edition right after | The payment is saved and answered as saved. No bib is announced, because its runner is gone | answers a saved payment when its runner is deleted before the bib is announced, in `admin-registration.controller.test.ts` |

7. The admin form says each refusal in every locale of the app. A change to a started edition reads "The edition has started: editing is locked." An edition that is gone reads "This edition no longer exists.", for a start, a change, a deletion, a new runner, a payment and a withdrawal. A lost session reads "Your session has ended. Sign in again." and a lost network reads "No connection. Try again.". A failure with no sentence of its own reads "Something went wrong. Try again.", never the text of the error. The settings form, a payment and a withdrawal say the same sentences, held by `RegistrationSettingsForm.test.tsx`, `RegistrationsPanel.test.tsx` and, for the runner's own withdrawal, `PaymentPage.test.tsx`. The runner's profile, the seat form and the team form say a lost session and a lost network in the same two sentences, held by `TeamJoinForm.test.tsx`. `admin-errors.core.test.ts` holds the wording, and `AdminPage.test.tsx` that a refused start or deletion stays readable on the page, and that a lost session and a lost network are said in French.
8. A runner sent for an edition that never existed gets a 404. Held by `runner.controller.test.ts`, returns 404 when the edition of the new runner is gone.
9. Every name the runner form accepts gives a runner. Its slug holds 64 characters at most, reads `runner` for a name of emoji, and takes a counter when another runner of the edition holds it. Two runners of one name are both accepted, the second as `dora-2`. Held by `runner.controller.test.ts`, accepts every name the form accepts, each under a valid slug of its own.
10. A form that edits a saved record sends only the fields its author changed. It then shows what the server saved. `EditionEditForm.test.tsx`, `RegistrationSettingsForm.test.tsx` and `RunnerProfileForm.test.tsx` hold it. The settings and the runner's profile had the same defect as the edition. The server keeps the fields a change does not name, held by the "keeps the price of one organiser and the stations of another" tests of `edition-settings.controller.test.ts` and "keeps the profile fields a change does not name" in `registration.controller.test.ts`.

11. Two people who change the same field from pages opened before either change: the first change is kept, and the second is refused whole. The list of stations counts as one field, the list of organisers as another, and the track as a third. The page reads "Changed meanwhile. Name: Lépin 2027. Submit again to replace.", with the label and the stored value of the field, cut after 20 characters. When several fields are refused it reads "Changed meanwhile. Name and 4 others. Submit again to replace.", with the label of the first one and the number of the others. The sentence holds in two lines at 375 px in every locale of the app. A date or a time is written as its field shows it. What the author typed stays in the fields, even when the stored profile is now complete, and the other fields show what the server holds. A second press replaces what was refused. Two people who ask for the same value are both accepted.

| What two people change at once | Test |
| --- | --- |
| The name, the start, the end, the length of a loop or the track of an edition | refuses the second of two changes of one %s, in `edition.controller.test.ts` |
| The same name, with both requests under way together | refuses the second of two names sent at once, and keeps the first, in `edition.service.test.ts` |
| An opening, a number of seats, a price, a text, the stations or the organisers | refuses the second of two changes of one %s, in `edition-settings.controller.test.ts` |
| A detail of one runner's profile, from two devices | refuses the second of two changes of one detail, in `registration.controller.test.ts` |
| The same detail, with both requests under way together | refuses the second of two changes of one detail sent at once, and keeps the first, in `registration.controller.test.ts` |
| The relay price emptied twice, or the first bib price and the first relay price | accepts both changes when %s, in `edition-settings.controller.test.ts` |
| What the page says when the new value cannot be read | says %s, not the failure of the read that follows, in `EditionEditForm.test.tsx` |
| The sentence of every field, alone or with others, with a value of 120 characters | holds in two lines at 375 pixels in %s, whatever was refused, in `stored-values.utils.test.ts` |
| A date or a time as its field shows it | the "as its field does in English" tests of `edition-form.core.test.ts`, `registration-settings-form.core.test.ts` and `shotgun-card.core.test.ts` |
| A profile that another device completed meanwhile | keeps the refused profile and what was typed once another device completed it, in `ShotgunPage.test.tsx` |
| What the page says and keeps, then replaces | the "another organiser saved first" tests of `EditionEditForm.test.tsx` and `RegistrationSettingsForm.test.tsx`, and "a profile changed meanwhile on another device" in `TeamJoinForm.test.tsx` |

12. Clicks of one edition never wait on each other. Held by `registration.controller.test.ts`, answers a click while another click of the edition is still being written. A seat of a deleted edition goes to nobody. A refund on it is still recorded, and the waiting runner gets no seat and no notification. Held by `admin-registration.controller.test.ts`, records a refund once the edition is deleted, and gives its seat to nobody. Its unpaid entries then read as waiting, with no deadline, on every screen and in every answer. Held by `admin-registration.controller.test.ts`, shows no seat of a deleted edition, to the organiser or to the runner, at every read. A transfer declared on it is refused as "not found". Held by the same file, refuses a declared transfer once the edition is deleted, and names the edition.
13. An edition holds 30 stations and 30 organisers at most. The form refuses one more when it is added, reads "30 stations at most. Remove one first." or "30 organisers at most. Remove one first.", and keeps what was typed. Removing one takes the sentence away. The server refuses one more too, held by `edition-settings.controller.test.ts`, takes 30 $list and refuses the 31st, keeping the 30. The form is held by `field-bounds.test.tsx`, says in $locale why one more is refused among the $list and keeps what was typed, until one is removed.

## Data shapes

No table or column changes. `DELETE /api/admin/editions/:slug` gains `edition`, the current edition among those left, or `null` when none is left, in the shape of `GET /api/editions/current`. `POST /api/admin/runners` gains the answer `404 { "error": "edition-not-found" }`, the one the edition routes already give.

Every field becomes optional in the bodies of `PUT /api/admin/editions/:slug`, `PUT /api/admin/editions/:slug/settings` and `PUT /api/me/profile`. A field left out keeps its saved value. The successful answers do not change.

The same three bodies take an optional `seen`, an object holding, for each changed field, the value its author had on the screen. The track is named `gpx` there. Under the lock, a field whose stored value is neither the one seen nor the one asked for is refused with `409 { "error": "change-conflict", "fields": ["displayName"] }`, and nothing of the change is written. A request without `seen` is not compared, so a page opened before the deployment still replaces what it finds. The name and the shape are those of Pragma.

`POST /api/admin/runners` no longer takes `slug`, because the server makes it from the name. A page opened before the deployment still sends it, and it is ignored.

## Success figure

The number of runners whose edition is gone stays at 6, the count of 2026-12-27:

`SELECT count(*) FROM runners r WHERE NOT EXISTS (SELECT 1 FROM editions e WHERE e.slug = r.edition_slug)`

No report of a lost change exists, so this guards against one. It repairs nothing an organiser complained about.

## Out of scope

- The 6 runners already left behind. Deleting them is a production write. No list of editions names theirs, so no screen should show them (inferred).
- Registrations and seat requests of a deleted edition. The deletion clears the runners and the punches only, before and after this change.

## Decided after the go

| Decision | Why |
| --- | --- |
| A start, a finish, a reopening and a deletion show once the server has answered, even when the read that follows fails, with the button waiting | Shown before the answer, each one removed the panel that has to say the refusal |
| The answer of a deletion names the edition left, and the page shows it | Without it the page could say that no edition exists while another one does |
| A payment on a deleted edition is refused | It left a runner of an edition that is gone |
| That refused payment reads the same sentence as the other refusals, "This edition no longer exists." | One cause has one wording |
| A form stays as it is after a refusal | What its author typed is not lost |
| After a refusal the page reads the record again and names the stored value in the sentence, with the typed one left in its field | The person compares the two, and one more press decides |
| A refused change is refused whole, its other fields included | One press gives one answer, and the second press sends them all |
| A second end-before-start refusal rereads the record too | The schedule on the screen is then the one that was judged |
| A profile refused in the seat or team form asks for no place | The runner reads the refusal before the place is taken |
| Two runners of one name are both accepted, where the second was refused before | The slug is made by the server, which already counts namesakes for paid registrations |
| A change of the bib price alone keeps what a relay team pays | The relay field shows the bib price while none is set, so its author reads that price as kept |
| A refusal whose new read fails reads "Changed meanwhile. Submit again to see the new value." | The person reads the refusal, not the failure of the read. The value is unknown, so the sentence does not name it |
| A relay price is compared as it is stored and as a team pays it, and refused when both differ | An empty relay price means the bib price, so either reading alone refused a change for no reason |
| The refusal of one field names its label and its stored value, cut after 20 characters | The sentence has to hold in two lines at 375 px, about 50 characters each, beside the longest label. An unbroken word of 20 characters always fits on a line |
| The refusal of several fields names the first label and counts the others, without a value | A sentence that names each value grows with their number and pushed the buttons under the bar. The cost is that a second press replaces values its author has not read |
| French reads "Déjà modifié. Nom : Lépin 2027. Revalide pour remplacer." | The former wording left no room for a value beside "Téléphone du contact d'urgence" |
| A date in a refusal follows the format of its field, the day first and 24 hours in both locales | The person compares the two |
| The profile form of a runner who has a place stays until its runner leaves the page | The new read can show a complete profile, and the form went away with the refusal and the typed value |
| A name, a slug, a licence, a Wero handle or a WhatsApp link cannot be typed past the length the server accepts, held by `field-bounds.test.tsx` | A name past its bound was refused without a word. The bounds of a station name, a Wero handle and a WhatsApp link moved to `domain/` so the form and the server read one number |
| The profile forms name a lost session and a lost network | A runner can act on either, and one cause has one wording |
| A withdrawal is refused once its edition is deleted, for an organiser and for the runner, under the same lock as the payment | It gave the seat to the first runner waiting, in an edition that is gone |
| A refund is still recorded once its edition is deleted, and hands no seat over | The organiser has sent the money back, so the record has to say it. |
| A seat is given in one short transaction of its own, which keeps the edition in place until the seat is written. The notification leaves after it | A deletion could land between the read of the edition and the seat. This covers a withdrawal, a refund, a claimed click, a settings save, the sweep and the seat of a new click. One transaction for each seat holds one entry at a time, so two of them cannot block each other |
| What needs the edition to exist (a click, a seat given, a payment, a withdrawal, a new runner) reads it with `FOR KEY SHARE`. A deletion and a settings save read it with `FOR UPDATE` | Two `FOR KEY SHARE` do not conflict, so the clicks of one second do not either, and both locks conflict with each other. Aurora DSQL has no `FOR SHARE`, takes no lock and compares at commit: the later of the two fails with `OC000`, and the database client runs it again ([concurrency control](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html), read on 2026-12-27). Pragma locks a voting round the same way |
| The seats of an edition are counted only while the edition exists, at the one place that computes a status. A paid entry of a deleted edition stays confirmed | The settings outlive the edition, so its seats were still counted, and a waiting runner read as holding one with a deadline that moved at each read. A paid entry has to stay refundable |
| A transfer declared on a deleted edition reads "This edition no longer exists." | With no seat left it would read "This bib is not waiting for payment.", which hides the cause |
| The tab of the organisers reads "Access" in English | "Organisers" is wider than its tab at 320 px. The tab lists who may open the admin screens, and the vocabulary keeps "organiser" as the only word for the person |
| The date error of the edition form sits 6 px closer to the fields below it on a short screen | With a refusal too, the buttons were drawn over the border of their card at 375 x 553 |
| The edition is taken first, then the entry, then the runner | One order leaves no two writes waiting on each other |
| The date error reads "The end must come after the start." alone | Its second sentence repeated the first, and pushed the buttons 11 px under the bar when a refusal showed too |
| One station or organiser too many is refused when it is added, with the bound in the sentence | The save failed as "Something went wrong". The two bounds moved to `domain/` so the form and the server read one number |
