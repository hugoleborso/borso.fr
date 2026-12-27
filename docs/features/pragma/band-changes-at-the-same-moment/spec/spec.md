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
11. An announcement that changes nothing is refused as `empty-update`. It answered 500 before (measured on 2026-12-27). Held by `concert-registrations/concert-registrations.controller.test.ts`, refuses an announcement that changes nothing, and names the concert on the wide event.

### On the phone

File names sit in `apps/pragma/site/src/lib/band/`.

12. While a member's change is on its way, another member edits or deletes the same row. Once the change is answered, the phone shows what the server holds, whether its list was being read, had just been read, or was being read for the first time. Held by `band-changes.test.ts`, shows what the server holds when another member %s and the answer to the change comes %s.
13. A row deleted with no network never comes back while the next waiting change leaves. Held by `band-changes.test.ts`, never brings back a deleted row while the next change made with no network leaves.
14. A list read while a change was confirmed drops its version tag, so the next read fetches it in full. Held by `confirmed-changes.utils.test.ts`, drops the tag of a read during which a change was confirmed.

## Data shapes

No table or column changes. Four answers are new.

| Route | New answer |
| --- | --- |
| `PUT /api/setlists/:id/votes/:songId`, `POST /api/setlists/:id/close` | `404 { "error": "song-not-found" }` |
| `POST /api/setlists/:id/entries`, `PUT /api/setlists/:id/entries/:entryId` | `404 { "error": "song-not-found" }` |
| `PATCH /api/concert-registrations/concerts/:sessionId/announcement` | `400 { "error": "empty-update" }` |
| `save_setlist`, the assistant tool | `{ "error": "song-not-found", "setlistId": ... }` |

The phone says these as it says every refused change, so no text is added.

## Success figure

Three counts stay at 0 in production. All three were 0 on 2026-12-27, so this change guards against a return and repairs no row.

| Rows left behind | Count | Out of |
| --- | --- | --- |
| Votes on a deleted improvement | 0 | 0 votes |
| Setlist entries without a song | 0 | 308 entries |
| Setlist scores without a song | 0 | 208 scores |

The first count proves little today, because the table holds no vote at all.

## Out of scope

- Two members who change the same field at once: the last one wins, as in [the spec of the waiting changes](../../writes-survive-the-network/spec/spec.md).
- An audience vote for a song deleted during the round. It stays, and only the setlist entry is prevented.
