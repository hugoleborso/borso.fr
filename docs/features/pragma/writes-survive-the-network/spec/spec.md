# What a member enters in pragma survives the network

## Who it is for

The band, on phones, in rehearsal rooms and venues with a poor signal. What changes for them: a change they made is kept until the server has it. Today a network cut can erase it.

The operator asked for it on 2026-12-23: a network cut is a problem when it breaks something, so find why the data is not resilient, and remove the cause.

## Evidence

Measured on 2026-12-23 with the real hooks of `tasks.queries.ts` against a stubbed `fetch`.

| Case | What happens today |
| --- | --- |
| A member renames a task and the network drops during the request | One request, no retry. The old title comes back on the screen and the new one exists nowhere |
| A member renames a task with no network, then the phone closes the app | The new title shows. No request left and 0 writes are on disk, so it is lost |
| A member adds a task, the server saves it, and the answer is lost | The task disappears from the screen. The member adds it again, and the server holds two |

Only recorded takes are safe, through `site/src/lib/take-queue.store.ts`. `apps/pragma/site/src/lib/query-client.setup.ts` keeps no write on disk (`isMutationPersisted` answers `false`) and retries none (`mutations: { retry: 0 }`).

Sentry holds one network failure in 90 days, `BORSOFR-17`. How many edits were lost is unknown, because a lost write reports nothing.

This replaces one line of [the first spec](../../first-features/spec/spec.md), section 5, "Edits made offline? Not supported in v1", which the operator's request overrides.

## Behaviours

1. **Kept before it leaves.** Every change a member makes is on the phone's disk before its request leaves, and stays there until the server answers.
2. **A network cut undoes nothing.** The change stays on the screen, and it is sent again when the network returns. The same holds for a server that answers 408, 429, 500, 502, 503 or 504. One exception keeps a single bad change from holding back every other: a change answered 500 at least five times over at least ten minutes is set aside. It stays on the phone, the member is told, and can send it again or drop it. No other answer, and no network cut, ever sets a change aside.
3. **Closing the app loses nothing.** At the next opening the waiting changes leave first, in the order they were made, and the screens then read fresh data.
4. **Order is kept.** Changes under one API root, such as `/api/setlists`, reach the server one at a time in the order they were made. A change waiting under one root does not hold another root. While a change is set aside, the later changes of the same row wait behind it, so an older value never overwrites a newer one. The other rows go on. When the phone's disk cannot be read at the opening, three times in a row, new changes leave without it. Whatever the state of the disk and the number of tabs, a change is set aside, never sent by itself, when a newer change of its row already left this phone.
5. **Sent twice, applied once.** A change whose answer was lost and is sent again is applied once. The second send gets the first answer, even when somebody changed the same thing in between.
6. **What was just added can be edited at once.** A row added with no network can be edited, moved or deleted before the server knows it, and everything arrives. Closing a sheet or leaving a screen loses nothing typed or asked before, even while an earlier save is on its way. A composition created with no network opens at once, from its creation and from the list. While a new row waits for its answer, its form is locked, until the server answers or the phone keeps the row, so nothing typed in between is lost. The comment field of a take stays open, because each comment is a row of its own.
7. **The member knows.** While a change waits, the banner says how many wait. It counts the changes of every open tab of the member. With no network it no longer says the application is read only. A form whose change is never kept, such as a password, says it needs the network and keeps what was typed.
8. **A refusal is said.** When the server refuses a change after the app was closed, the member is told what was refused. With the app open, it is said at once, over an open sheet too, as behaviour 8 of `december-quality-pass` describes, and what was typed stays in its form while the form is open. Once the form is closed, the sentence shows what was typed behind "Show", so it can be read and copied. That covers every word, link, address and number typed, and holds for a form that said the refusal itself before it closed. The refused change stays until the member drops it, sends it again, or changes the same thing with success, from any screen: a save that carries every field refused, a score or a vote set or cleared, or the deletion of the thing or of the row that the change names as its holder, such as the composition of a lane, the concert of a gear item or the member of a score. A change does not name every row its thing depends on, such as the lane of a clip, the song of a setlist entry or of a commented take, or the concert a setlist was being attached to. Once such a row is deleted, the refusal stays until the member drops it. A refused deletion stays while the thing is only edited. Saving another row never clears it, not even the transition note of the same two songs the other way round, and one refused change is never counted twice. A refusal is said in one place, whether it comes at once, late or after a restart. A text says it is saved only once the server has it, and says it is kept on the phone while it waits. A change set aside is said to be not saved, since the server may never have seen it, and the control that drops a change is named for what it does.
9. **Nothing private lingers.** A password, a passkey answer or a token is never written to disk by this mechanism. A waiting change is sent only as the member who made it. It waits when that member signs out, and another member on the same phone neither sees nor sends it.
10. **A new write is covered without anyone thinking of it.** A write is kept by default. The writes that are not are in one list, each with its reason, and a test fails when a route the API serves is in neither group or when the list names a route that does not exist.
11. **Reads recover too.** A read that fails on the network keeps showing the saved copy when there is one, and is read again by itself when the network returns. A page nobody has touched for nine minutes waits for the next gesture, then reads at once. A screen never says a list is empty, nor counts it as zero, when it could not read it. The first read of a list opens at once, even while a change of that list waits, and is made again once the server has applied the change. A change made while that first read is on its way does not leave the list closed. That first answer is shown without the rows whose deletion waits, and with the texts and numbers of the changes that wait. A row created meanwhile joins the list once the server has it. The page of a row whose creation waits, or was refused, never says that the row was deleted. A new attempt never replaces a screen already shown, nor closes a sheet open over it.
12. **Sentry hears when data is at risk.** Reported: a change that could not be written to disk, a change refused after a restart, and a change still waiting after 24 hours. A network cut that lost nothing stays silent. An alert raised with no network leaves once the server has answered a request again. The browser saying it is online is not enough, and closing the app does not lose it. A disk that stays unreadable is reported too.

### The phone at a concert

The operator added this on 2026-12-24, after the concert of 2026-12-17: the setlist, or the transitions, seemed to be missing from the phone. Measured on production builds in a browser at 375 px, before the change:

| Case | What the phone shows |
| --- | --- |
| A new version of pragma came out that day, and its first reads fail | No band data at all. The saved copy was thrown away with each new version, and pragma was deployed on the afternoon of the concert |
| The app is opened, its reads fail, and it is opened again | The setlist is gone. A read that failed took its copy off the phone |
| The stage view of a setlist never opened at home | No note between two songs, and no name of who changes instrument |

13. **Everything the evening shows is on the phone.** Once signed in, the app loads the next session, its gear, its setlists with their entries and breaks, every song, the transition notes, the members, the instruments, the tasks and the profile. The session with its tasks, its gear, its setlist and the stage view then need no network, even when they were never opened. The stage view reads its notes from the same list as the setlist, and so does the sheet that changes one.
14. **The copy follows the band.** What another member changed is read again when the app opens, when a change arrives over the live connection, and when that connection reopens after the phone was locked, whether or not a screen shows it.
15. **A failed read erases nothing.** The copy stays on the phone through any number of openings without network. It is read again as soon as the network answers, by itself, whether or not a screen shows it. An attempt sends the read, and sends it once more a second later before it counts as failed. The wait between two attempts doubles from one second, up to the ceiling the live connection uses. It starts from one second again after a success, and at each opening.
16. **A new version erases nothing.** The app opens on the copy the earlier version kept, and reads everything again. The "reset" button of the crash screen forgets that copy.
17. **The app itself opens.** A new version replaces the one on the phone only once it is there in full. After three seconds without a full answer, or when the site itself is down, the app opens on the version it holds, and takes the new one at the next opening. Addresses the server answers itself, such as `/api`, are left alone.

## Data shapes

- **Waiting change, on the phone (IndexedDB).** `key` (UUID), `memberId`, `root`, `sequence`, `method`, `path`, `body`, the allowed headers, `madeAt`, `state`: `waiting` or `refused`.
- **`Idempotency-Key` header.** The `key` above, sent with each attempt.
- **Set-aside fields of a waiting change.** `serverErrors` holds the number of 500 answers and the time of the first, and `canSendAgain` says the member may send it again.
- **Note of what left.** `localStorage` keeps, for each API root, the path, the member and the identifiers of the last change that left for each row, never the typed words, for 14 days. It is how an older change of the row is recognised, in another tab too.
- **Note of what is gone.** `localStorage` keeps the path, the member, the identifiers and the key of a change that was answered or dropped, for 14 days, so it does not come back when the disk refused to delete it.
- **`isOverdueReported`** on a waiting change says Sentry already heard of it.
- **Alerts not delivered.** `localStorage` keeps the alerts Sentry has not received, without the typed words, until the server answers a request.
- **`idempotent_write` table.** `key` (primary key), `member_id`, `visitor_fingerprint`, `request_fingerprint` (method, path and body), `status`, `content_type`, `body`, `created_at`, `answered_at`. Rows older than 30 days go with the existing daily job. A change that waited more than 14 days is shown as refused and is not sent, in a tab left open too.
- **Creates.** A create accepts the `id` the phone chose. A second create of the same `id` answers with the row that exists. A setlist entry also accepts the `index` it goes to.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| idempotent_write | part of the change a member sent: the answer of the server, kept 30 days or until the member is deleted | every form of pragma that changes something, when its change reaches the server | no screen shows it, because such a screen would serve no purpose, 2026-12-23 |

## Limits

- Two members who edit the same field while one is offline: the last one to arrive wins, as today.
- Safari erases the storage of a site after 7 days of Safari use without a gesture on it. An application installed on the home screen is exempt ([WebKit](https://webkit.org/tracking-prevention/), read on 2026-12-23).
- A change made by an assistant through MCP does not go through the phone, so it is out of scope.
- Files, such as posters and chart PDFs, need the network at the moment they are chosen. Recorded takes keep their own queue.
- When the browser refuses `localStorage` alone, an alert not yet delivered is lost if the app closes.
- When it refuses the disk too, these notes last only as long as the tab. An older value can then still win between two tabs, and an alert is lost if the app closes.
- While a later change waits behind one set aside, the screens reading the same data keep the copy they hold, so what the member typed stays visible. What others change there shows once the member sends or drops the change set aside.
- The friends signed up, the public page, the vote and the takes of a session need the network, unless they were opened before.
- Only the next session is loaded ahead, as the first spec decided. An older or later setlist is on the phone once it was opened there.
- A chart in PDF or image, the covers and the recorded takes need the network. The text charts are kept.
- The copy is forgotten seven days after the app last saved it.
- A visitor with no account, who votes or changes a registration, needs the network. Nothing of theirs is kept, because their token must not reach the disk.

## Out of scope

- Merging two concurrent edits of one text.
- The other applications. The dantotsu lists the ones that hold the same defect.
