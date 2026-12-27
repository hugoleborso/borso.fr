# The whole band is on the phone, with or without network

> Ratified by the operator on 2026-12-25.

## Perspectives confronted

- [x] **Client / business**: two members can work on the same song and neither loses their work, except on the very same field (2026-12-25).
- [x] **Product**: the sound of the takes needs the network, and everything the band writes does not (2026-12-25).
- [x] **Tech-lead**: a library carries offline first, for reads and for writes. TanStack DB (2026-12-25).
- [x] **Developer**: the whole site moves in one pull request, on a release candidate, and the hand-written outbox goes (2026-12-25).
- [x] **Designer**: what needs the network is greyed with an icon, and the banner dates old data (2026-12-25).

## Why

For the band, in rehearsal rooms and venues with a poor signal. Today the phone keeps the next session and the pages already opened. At the concert of 2026-12-17 a setlist seemed to be missing, because nothing had loaded it. Each new kind of data needs its own case, and one was forgotten.

- **Output metric:** no member finds something missing on stage or in rehearsal.
- **Input metrics:** each screen in scope opens with no network without having been opened before. A read route in neither group fails a test. The hand-written outbox is gone.
- **Field observation:** [the setlist missing on stage](../../../../dantotsus/the-setlist-missing-on-stage.md) reproduces the loss on two production builds.

Measured in production on 2026-12-25: the texts of the thirteen main tables weigh 530,000 characters, the 27 takes 271 MB, the four posters 12 MB.

## Result

No new screen. The existing screens show with no network what they show today. Three things change to the eye: a greyed control with an offline icon, an offline pill of one line in the header of the page, and no red line over data the phone holds.

- **Audience:** the signed-in members.

## Use cases / edge cases

### Reading

1. After signing in, the phone loads every session, setlist, entry, break, song with its text charts, transition note, member, instrument, mastery score, gear item, task, composition with its sketch, inspiration, improvement, bar, band link, the state of the Spotify connection, and the list and comments of every take. No page needs to have been opened.
2. The list of friends signed up is on the phone for the next concert only. Those of past concerts leave it.
3. With no network, each of these screens opens and shows its data.
4. The data stays until the member signs out, however long the app stays closed. Signing out erases it.
5. A new version of the app erases nothing.
6. When the network returns, the lists that changed are read again by themselves. While the live connection is open, no list is read as long as nobody changes anything. When somebody changes something, the lists that may depend on it are asked again, because one change can touch rows of several lists. One that did not change is not downloaded again: the server answers 304. When the network returns, a list that changed may be downloaded twice: the second read catches a change made during the first. Checking that the member is signed in is a request apart, which asks for the instruments and always gets them whole. The Spotify connection is asked at each visit of a screen that shows it, because no live message says that it changed.
7. With no network, a pill says "Offline". The two stage views, of a setlist and of a song, show no pill. When the last sync is not from the same day, it adds its short date. It adds the number of changes waiting, and shows that number alone while online. It stands at the top right, on the line of the title or of the way back, on a phone and on a desktop. When that line has no room, it stands on another line of the header, or before a button. It takes no height from the page, never wraps, and never covers a title, a text or a control. Where no line has room for all of it, it drops the word "waiting", then the number, then keeps only its dot in the margin. A screen reader always gets the whole sentence. The red line about data that could not be loaded stays away while the screen shows data the phone holds. It comes for data the phone does not hold, and for a read the server answers with an error. A phone that says it is online while its reads get no answer counts as a phone with no network here: the pill says "Offline" and the red line stays away over held data, until the server answers a request again. A request left without an answer does not count while the server answers another one. A page open to a visitor with no account shows no pill. There the red line comes when a read is cut or waits for the network, even over data already shown, such as a round of the audience vote.

### Writing

8. A change made with no network shows at once, survives closing the app, and leaves by itself when the network returns, once, in the order it was made.
9. Only the fields a member changed leave. When two members changed different fields of one thing, both hold. When both changed the same field, the later one is refused and its author is told (behaviour 15 of the source-tracks-merged-across-members spec).
10. A new order of a setlist applies even when somebody added or removed a song meanwhile. The added song stays right after the song it followed, or first when it was first. The removed song stays removed. Between two orders, the later one is refused and its author is told (operator, 2026-12-26, behaviour 13 of the source-tracks-merged-across-members spec).
11. A change whose thing was deleted by somebody else gives one message. It names what was deleted, shows what was typed so it can be copied, and leaves by itself once seen. It covers a thing the change depends on without naming it: the lane of a clip, the song of a setlist entry or of a commented take.
12. Another refusal stays until the member drops it, sends it again or changes the same thing with success.
13. A change the server answers 500 is set aside after eight tries, about two minutes. It is said to be not saved, and can be sent again or dropped. The changes behind it then leave.

### What needs the network

14. Greyed with an offline icon, and back by themselves with the network: playing a take, the search on Deezer, the search for a bar, free slots, the live vote of the audience, sending a file, the friends of a past concert, passwords, passkeys, calendar feeds, connecting the Spotify account and exporting a setlist to Spotify. An export leaves once the changes made before it have left. The playlist takes the name the setlist has then, so a refused rename never reaches it. When one of them is cut, the export says that it needs the network and is not sent.
15. A phone that says it is online while the network fails still shows them as usable. Pressing one then tells of the connection or of the action that failed, and nothing typed is lost.
16. A recorded take keeps its own queue.

### Against the merged spec

[What a member enters survives the network](../../writes-survive-the-network/spec/spec.md) still holds, with these differences.

| Behaviour there | Difference |
| --- | --- |
| 1, kept before it leaves | On a computer with several tabs, only one tab writes to disk. A change made with no network in another tab is lost if that tab closes first. Accepted by the operator, 2026-12-25 |
| 2, set aside after five answers of 500 over ten minutes | Eight tries, about two minutes, because the others now wait behind it |
| 4, one line per API root | One line for everything. A later change of a row no longer waits behind one set aside. Sending that one again puts its value back, by the member's own choice |
| 7, the banner counts every tab | The pill counts the changes on disk and those of its own tab |
| 13, the next session is loaded ahead | Everything is |
| Limits, the copy is forgotten after seven days | It is kept until sign-out |

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Which recorded takes can be heard with no network? | None, the ones already listened to, or every one | None (operator, 2026-12-25) |
| Two members change the same thing | Keep both, keep both and warn, or the last form replaces the other | Keep both (operator, 2026-12-25) |
| Which lists of friends signed up are on the phone? They hold first names and email addresses | The next concert, every concert, or none | The next concert (operator, 2026-12-25) |
| What does a control that needs the network show without it? | Greyed, normal then a message, or hidden | Greyed with an icon (operator, 2026-12-25) |
| What does a member see of a change whose thing somebody deleted? | A message once, nothing, or a message to dismiss | A message once (operator, 2026-12-25) |
| One member reorders a setlist while another adds a song | Keep both, add it at the end, or refuse (no change) | Keep both (operator, 2026-12-25) |
| How long does the phone keep the data? | Until sign-out, 30 days, or 7 days (no change) | Until sign-out (operator, 2026-12-25) |
| How does a member know the data is old? | The date when older than a day, always, or never | The date when it is not from the same day (operator, 2026-12-25) |
| Does the red line about data that could not be loaded show with no network over a screen that has its data? | Remove it there, or keep it | Remove it (operator, 2026-12-26) |
| Which library carries it? | [ADR-2026-12-25T1157](../../../../adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md), options A to G | TanStack DB (operator, 2026-12-25) |
| When is a change answered 500 set aside? | Eight tries, or ten minutes (no change) | Eight tries, about two minutes (operator, 2026-12-25) |

**Out of scope:** the other applications, visitors with no account, the merge of two edits of one text, and changes made by an assistant through MCP.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| [ADR-2026-12-25T1157](../../../../adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md) | TanStack DB collections and its offline transactions, no hand-written outbox | Every read goes through a collection or a listed exception. Every write sends only the changed fields, with the key of the library |

## Changes

### Types / domain model

- **Collection.** One per kind of row of the band, keyed by its identifier. Its links to other collections are declared once, and behaviour 11 reads them.
- **Refused change, on the phone.** The row, the fields typed, the reason, and whether it can be sent again. It belongs to the member who made it.
- **Time of the last sync, on the phone.** Read by the offline pill.

### Database changes

None. The `idempotent_write` table stays as it is.

### Records

None. No table is created.

### Files to change

- `apps/pragma/site/src/lib/queries/`: each module becomes a collection with its live queries.
- `apps/pragma/site/src/lib/outbox*`, `kept-changes-over-read.core.ts`, `offline-reading.queries.ts`: removed.
- `apps/pragma/api/src/setlists/`: the order accepts a setlist that changed.
- `apps/pragma/domain/`: the group of each read route, next to the group of each write route.

Risks the plan must settle first:

- The changes waiting in the old outbox on the day of the new version still leave, once.
- Safari on an iPhone, in the installed app, keeps the data and the changes after a restart.
- Whether an unchanged list can be spared at an opening, inside `/api/read-batch`.

### Test strategy

- **Unit tests** at 100% on the links between rows, the order of a changed setlist, the fields sent, and the date and the place of the offline pill.
- **A test of the routes** fails when a read route is neither in a collection nor an exception with its reason.
- **An offline walk** signs in, closes, cuts the network and opens every screen of behaviour 1, as `concert-without-network.test.tsx` does for the concert.
- **The tests of the merged spec** (`kept-writes.test.tsx`, `kept-setlist-writes.test.tsx`) keep their cases and change only where the table above says so.
- **End to end:** two members change one song, and reorder and extend one setlist.
- **`/visual-validation`** drives behaviours 3, 7, 8, 11, 13 and 14 at 375 px. It proves the input metrics only.
- **`/technical-validation`** reads the diff against this spec.

## Production strategy

### Analytics

- **Input metrics:** the wide event of each write carries how long the change waited on the phone and the number of tries. Target: no change waits over 24 hours with the app in use.
- **Output metric:** what the members say after each concert. Out of CI.

### Zero-defect strategy

Sentry hears of a change that could not be written to disk, a change refused after a restart, a change set aside, a change waiting over 24 hours, and a collection that opens empty after having held rows. A network cut that lost nothing stays silent.
