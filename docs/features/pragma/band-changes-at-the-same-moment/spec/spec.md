# Two members act at the same moment, and nobody is told a lost change was saved

## Who it is for

The band, when two phones change the same thing within a second, and the audience that votes as a round closes. What changes for them: the second write is either applied or refused, and both phones then show what the server holds.

The smallest change that meets it: each write that names another row claims that row in its own transaction, the way `takes.service.ts` already claims a song, and a phone reads a list again when somebody else may have changed it during its own write.

## Evidence

- The writes below checked the other row in one statement and wrote in another, so a deletion could land between the two (read in the code on `main`, 2026-12-27).
- Closing a setlist vote, scoring a song and settling a round never checked the song. On 2026-12-27 a test deleted the song during each: all three kept a row naming a song that was gone.
- `SELECT ... FOR KEY SHARE` conflicts with a deletion and with `FOR UPDATE` on Aurora DSQL ([concurrency control](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html), read on 2026-12-27). The database client already retries a transaction that loses such a conflict.

## Behaviours

### On the server

Each race test runs both writes against a real Postgres, and holds the first one on a lock until the second one waits or answers. File names sit in `apps/pragma/api/src/`.

| # | What happens at once | Result | Test |
| --- | --- | --- | --- |
| 1 | An audience vote is being written as the round settles | The vote counts | `audience/audience.controller.test.ts`, counts a vote still being written when the round settles |
| 2 | A vote or a retraction arrives while the round settles | It is refused as `round-closed`, and the result stands | same file, refuses a %s sent while the round settles |
| 3 | The winning song is deleted while the round settles | The round settles, and no setlist entry is left without a song | same file, settles a round whose winner is being deleted, and appends no entry without a song |
| 4 | An improvement is deleted while a member votes for it | The vote is refused as not found, and no vote is left | `improvements/improvements.controller.test.ts`, answers 404 to a vote for an improvement being deleted, and keeps no vote |
| 5 | A concert is deleted while a member saves its announcement | The announcement is refused as `not-a-concert` | `concert-registrations/concert-registrations.controller.test.ts`, refuses the announcement of a concert being deleted |
| 6 | A song is deleted while a member closes a setlist vote with it, or scores it | It is refused as `song-not-found`. The vote stays open, and no entry or score is left | `setlists/voting.controller.test.ts`, refuses a %s naming a song being deleted, and keeps no trace of the song |
| 7 | A song is deleted while an assistant creates a setlist with it | It is refused as `song-not-found`, and the refusal names the setlist, which exists and is empty | `setlists/setlists-tools.controller.test.ts`, names the setlist it created when one of its songs is being deleted |

8. A setlist entry that names a song already gone is refused, whether it is added alone, added in a batch or changed to that song. Nothing of the batch is written. Held by `setlists/setlist-entry.service.test.ts`, refuses a song that is gone whichever way it comes in, and writes nothing. An entry changed to a song while that song is being deleted keeps its former song, or goes with the song when the change came first. Held by `setlists/setlists.controller.test.ts`, refuses to change an entry to a song being deleted, and keeps its former song, and deletes an entry with the song it was just changed to.
9. Removing several entries at once removes those still there and closes the gap. When none is there, the answer is not found. Held by `setlists/setlist-entry.service.test.ts`, removes the entries still there in one call, and closes the gap.
10. Taking a score off a song that is gone is accepted, because the result is the one asked for. Held by `setlists/voting.controller.test.ts`, takes the score off a song that is gone without a refusal.
11. An announcement that changes nothing is refused as `empty-update`, even when it names what its author saw. It answered 500 before (measured on 2026-12-27). Held by `concert-registrations/concert-registrations.controller.test.ts`, refuses an announcement that sends $sent, and names the concert on the wide event.

17. Closing a setlist vote replaces only the songs and breaks its author saw. A song or a break added since stays, after the songs the close keeps, in the order it had. Held by `setlists/voting.controller.test.ts`, keeps the songs and the breaks added since its author looked, after the songs a close keeps, and keeps a break being added while the vote closes. With two phones, held by `apps/pragma/test/two-members.test.ts`, keeps the song the other added while the vote was closed with no network, after the songs kept, and keeps the song the other added while the closing panel was open, once the phone has read it.
18. A close is refused as `change-conflict` when it would erase a change its author never saw. That is the song, note, key, capo, energy or line-up of an entry, the name of a break, or the order. The vote stays open and nothing changes. Held by `setlists/voting.controller.test.ts`, refuses a close over $change of a song changed since its author looked, and changes nothing, refuses a close over $change changed since its author looked, and changes nothing, and refuses a close when a note its author never saw is being written, and keeps the note. With two phones, held by `apps/pragma/test/two-members.test.ts`, refuses a close over a note the other wrote while the closing panel was open, then takes it once the panel is opened again.
19. Of two closes that saw the same setlist, one applies and the other is refused as `not-voting`. Held by `setlists/voting.controller.test.ts`, applies one of two closes that saw the same setlist at the same moment, and keeps the song added since.
20. A close kept on a phone by the earlier version names nothing seen, and still replaces the whole setlist. Held by `setlists/voting.controller.test.ts`, replaces the whole setlist when a close does not say what its author saw, and `apps/pragma/site/src/lib/queries/change-requests.queries.test.tsx`, sends a close kept on the disk before it named what its author saw.

### On the phone

File names sit in `apps/pragma/site/src/lib/band/`.

12. While a member's change is on its way, another member edits or deletes the same row. Once the change is answered, the phone shows what the server holds, whether its list was being read, had just been read, or was being read for the first time. Held by `band-changes.test.ts`, shows what the server holds when another member %s and the answer to the change comes %s.
13. A row deleted with no network never comes back while the next waiting change leaves. Held by `band-changes.test.ts`, never brings back a deleted row while the next change made with no network leaves.
14. A list read while a change was confirmed drops its version tag, so the next read fetches it in full. Held by `confirmed-changes.utils.test.ts`, drops the tag of a read during which a change was confirmed.

### On the screen

File names sit in `apps/pragma/site/src/`.

15. A choice whose row is deleted while it is picked is neither shown, counted nor sent, and the other choices stay. A list not read yet drops nothing.

| Screen | What is picked | Test |
| --- | --- | --- |
| Add songs to a setlist | Songs | `components/organisms/SetlistSongPicker.test.tsx`, counts and sends only the picks still in the list once a picked song is deleted |
| Songs of a practice | Concerts, setlists, songs | `components/organisms/gone-choices.test.tsx`, counts only the sources still there, and saves only the songs still there |
| Order the songs of a practice | Songs | `components/organisms/practice-songs.hook.test.tsx`, saves the songs of a shared setlist in one of the practice, then opens its order |
| Close a setlist vote | Kept songs | `components/organisms/VoteClosePanel.test.tsx`, counts, lists and sends only the kept songs that are still there |
| Task | Assignee, song, session | `components/organisms/TaskForm.test.tsx`, shows no choice in their place, and saves none |
| Bar | Owner | `components/organisms/gone-choices.test.tsx`, saves a bar %s |
| Gear item | Holder | `components/organisms/GearItemSheet.test.tsx`, puts an item held by a member who left back to find, and saves it so |
| Gear on the stage | Holder the list is filtered by | `routes/sessions/SessionGearPage.test.tsx`, shows every item again once the member it filters by has left |
| New practice | Prepared concert | `components/organisms/gone-choices.test.tsx`, creates a practice %s |
| Take from a file | Session | `components/organisms/TakeUploadForm.test.tsx`, queues a take for a session %s |
| After a concert sign-up | Member the visitor comes for | `components/organisms/gone-choices.test.tsx`, has a visitor name no member who left, and send nothing in their place |

   Closing a setlist vote also keeps the order, the additions and the removals of the member. Until they change something, the panel follows the ranking. Held by `routes/setlists/SetlistVotePage.test.tsx`, keeps the changes of the member closing the vote when a scored song is deleted, keeps those changes when another member scores a song, and shows the new points, and follows the ranking until the member changes the proposal.

16. A visitor whose vote, retraction or song request arrives after the close is told "The vote is closed.", in French "Le vote est clôturé.". Every other refusal keeps its sentence. Held by `routes/vote/VotePage.test.tsx`, tells the visitor of %s made over %j and refused as %s: %s, and tells the visitor that the vote is closed when a song is asked for too late, and says that the vote is closed in French too.

## Data shapes

No table or column changes. A close names the songs and breaks its author saw, in their order, with every field a member can change:

```ts
// POST /api/setlists/:id/close
{ songIds: string[]; entryIds?: string[]; itemsSeen?: { id: string; [field: string]: unknown }[] }
```

Five answers are new.

| Route | New answer |
| --- | --- |
| `PUT /api/setlists/:id/votes/:songId`, `POST /api/setlists/:id/close` | `404 { "error": "song-not-found" }` |
| `POST /api/setlists/:id/entries`, `PUT /api/setlists/:id/entries/:entryId` | `404 { "error": "song-not-found" }` |
| `POST /api/setlists/:id/close` | `409 { "error": "change-conflict", "fields": [...] }` |
| `PATCH /api/concert-registrations/concerts/:sessionId/announcement` | `400 { "error": "empty-update" }` |
| `save_setlist`, the assistant tool | `{ "error": "song-not-found", "setlistId": ... }` |

The phone says these as it says every refused change, so they add no text. The one new text is the sentence of behaviour 16. The server already answered `round-closed` in the body, and the phone dropped it.

## Success figure

Three counts stay at 0 in production. All three were 0 on 2026-12-27, so this change guards against a return and repairs no row.

| Rows left behind | Count | Out of |
| --- | --- | --- |
| Votes on a deleted improvement | 0 | 0 votes |
| Setlist entries without a song | 0 | 308 entries |
| Setlist scores without a song | 0 | 208 scores |

The first count proves little today, because the table holds no vote at all.

## Out of scope

- Two members who change the same field at once: the later one is refused, by behaviours 13 to 22 of [the changes merged across members](../../source-tracks-merged-across-members/spec/spec.md).
- An audience vote for a song deleted during the round. It stays, and only the setlist entry is prevented.

## Decided after the go

- A vote that arrives after the close says that the vote is closed, instead of "The change could not be saved. Try again.", because trying again cannot work. The sentence takes its words from the button "Close the vote", in French "Clôturer le vote". The existing "No vote is open at the moment. The band opens one from the stage." is not reused: the page already shows it under the notice, and it is false once the next round has opened.
- The same sentence answers a song asked for after the close, because the server gives the same reason.
- A choice that is gone is left out when the screen is drawn and when it is sent. No second state follows the list, so none can lag behind it.
- A bar whose owner left still reads "former member" in its form, and is saved without an owner. The server already clears that owner when the member is deleted.
- Once a member has changed the proposal of a setlist vote, a new score no longer resets it. A song that enters the ranking then waits under "Left out", and every kept row shows its points of the moment.
- A song added since the author of a close looked stays even when the close keeps the same song, so it is listed twice until a member removes one. Nothing is dropped in silence.
- What a member saw is the setlist as it was when they opened the closing panel. The phone may read a newer setlist while the panel is open, and it no longer passes that one off as seen. A refused close shuts the panel. Opening it again shows and names the setlist as it is then. One sentence above the list names the first change since the refused close, by its kind and its song or break, such as "Note changed: Naima", and counts the others. It names only what refuses the close, so a note, a key or a name cleared since is left out. It stays until the vote closes or the member leaves the page. Held by `apps/pragma/test/two-members.test.ts`, refuses a close over a note the other wrote while the closing panel was open, then takes it once the panel is opened again, and `apps/pragma/site/src/routes/setlists/SetlistVotePage.test.tsx`, names the first change since a refused close and counts the others, until the member leaves.
- The closing panel opens once the phone has read the songs, the entries and the breaks. Until then the page says "Loading…", on the margin of the page, and a phone that could not read them offers no close. A list not read is never sent as an empty one.
- The other forms follow the same rule. A form sends the fields its author typed over, with the value each had when it opened. A field left alone is not sent, so what another member saved there stays. Held by `apps/pragma/site/src/routes/open-forms.test.tsx`, sends of $form what its author typed and what they saw, and nothing else.
- A form that stays open after such a refusal keeps its text, and is refused again until it is opened again. Held by `apps/pragma/site/src/routes/open-forms.test.tsx`, is refused again at a second press on %s, which names what its author opened it on. The notice still offers what was typed.
- Two places are the exception. Each names, at the second press, the note the phone holds by then, as a refused change sent again does.
  - The note between two songs. Held by `apps/pragma/site/src/components/organisms/TransitionCommentModal.test.tsx`, names, at a second press after a refusal, the note the phone holds by then.
  - The retry button of a song's note in a setlist. Held by `apps/pragma/site/src/components/organisms/entry-note-save.hook.test.tsx`, names the note its author typed over, then the one the phone holds when asked again.
- The message to the bars and the name of a break keep the text being typed when another member's version arrives. Held by `apps/pragma/site/src/routes/open-forms.test.tsx`, keeps the name of a break being typed, and names the one its author typed over.
- Each change of a row says what its author saw: the values a form opened on, or `as-shown` for one tap on what the screen shows. The phone fills in nothing on its own. The compiler refuses a change whose form leaves out the value seen of a field it can send. Held by `apps/pragma/site/src/lib/band/change-of.types.test.ts`, refuses to type-check while a field it can send has no value seen.
- What is typed while a save is on its way names what that save wrote, so no member is refused against their own change. A refused save takes that back. Held by `apps/pragma/site/src/routes/open-forms.test.tsx`, names, for what is typed on %s during its save, what that save wrote. The name of a break typed on after a refused rename names the stored name again. Held by the same file, names the stored name of a break when its rename is refused while it is typed on.
- What an author saw is named as the server stores it, never as the screen draws it. A number of songs or a message to the bars nobody ever set is named as none, not as the default drawn in its place. A text the server trims, such as a name, a title, the contact details, the announcement, the note between two songs or the message to the bars, is trimmed by the form before it is sent. Any other text, such as the notes of a task, a bar, a song or an entry, is sent and stored as typed. Either way the text sent, the text stored and the text named next are one. Opening or closing a vote sends the number of songs only when one was typed. The state of a setlist nobody ever voted on is read from the database as closed, so every answer, comparison, assistant tool and live message says closed. A phone on the version before still names it as none, and the server reads that as closed. Held by `apps/pragma/test/one-member-alone.test.ts`, on the real API and Postgres, saves three times, each once the last is answered: $form, saves what is typed while the last save is on its way: $form, saves at once, twice while a save is on its way: $form, saves over $stored, opens a vote nobody ever opened, applies two numbers, then closes it, creates a setlist, then opens its vote from the menu, and renames a setlist nobody ever voted on, then opens its vote from the menu. The same file fails when a change accepts a field that no row fills, unless it says why.
- An assistant reads the line-up of an entry in the form it writes it, so it can name it as seen. Several instruments are a list, a member who sits out has an empty list, and `lineupOverride` holds the line-up of that entry alone. Held by `apps/pragma/api/src/setlists/setlists-tools.controller.test.ts`, takes the line-up of an entry as the assistant read it, two instruments and a member sitting out included.
- An assistant names the friends each member brings to a session by member, as it reads them. Held by `apps/pragma/api/src/sessions/sessions-tools.controller.test.ts`, takes the friends of each member by name, and as the assistant read them. `save_session` refuses a `seen` without a `session`, because a new session was seen by nobody. Held by the same file, refuses to add a session that says what its author saw, and adds none.
- `GET /api/setlists/:id/votes` answers `targetSongCount` as `null` when no number of songs was set, as the other routes do, where it answered the default of 15. No screen reads that route. Held by `apps/pragma/api/src/setlists/voting.controller.test.ts`, reads a setlist that was never voted on as locked, with no number of songs.
- A song another member adds to a practice while its songs are being chosen appears ticked, and stays.
- Saving the songs of a practice unlinks only the shared setlists its author saw linked when the sheet opened. One linked since stays linked, and its songs are not copied into the setlist of the practice. Held by `apps/pragma/site/src/routes/open-forms.test.tsx`, unlinks the shared setlist its author saw, and leaves the one linked while the songs are chosen.
- Clearing a note, a key or the name of a break never refuses a close, because the close erases it too.
- A deletion always goes through, even over a change its author never saw, and nobody is told that the change went with it (operator, 2026-12-27). A change that arrives after the deletion is still refused, and its author is told.
