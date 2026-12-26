# Visual validation — The whole band is on the phone, with or without network

- Continues: [`visual-validation-2026-12-26-0857.md`](visual-validation-2026-12-26-0857.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma at commit 1ec44881d, at http://localhost:5174, driven through local proxies that cut the network
- Run at: 2026-12-26T09:47:05Z
- Tooling: agent-browser 0.45.1, and Playwright 1.66.1 for the scripted walks

## Test data

The data is that of [`visual-validation-2026-12-26-0857.md`](visual-validation-2026-12-26-0857.md), recreated from its scripts in a new database. No line is added. The two long compositions of those scripts were refused by the API for a missing id, and no row here needs them.

## Assertions

Only the rows asked for are checked again. The application code is the one of the previous run. The spec changed for 6e and 7a.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 4b | Use cases | "Signing out erases it." | Read every button and link of seven screens and of the five account tabs, and searched the code. Deleted the session on the server instead | No control signs out. When the server ends the session, the phone goes to `/login` and 54,224 characters of storage fall to 668, with no song and no friend `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/04b-account.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/04b-session-ended.png` | UNVERIFIABLE |
| 6e | Use cases | "One that did not change is not downloaded again: the server answers 304. Checking that the member is signed in is a request apart, which asks for the instruments and always gets them whole." | Read the status, the validator and the body of each answer, inside the batches too, at a new opening, after a rename, after four returns with nothing changed and five with one song renamed | The sign-in check matches the spec, and every list unchanged since the last sync answers 304. After a return with one song renamed, `/api/studies/overview` answers 200 twice with the same content, about 2,400 characters each time, in five returns of five | FAIL |
| 7a | Use cases | "With no network, a pill says "Offline". The two stage views, of a setlist and of a song, show no pill." | Cut the network the same day, then opened 29 routes at six sizes in two languages. Again with 12 changes waiting and data three days old, with `onLine` false, then true | "Offline" or "Hors ligne" on the 27 other routes, at each size, with no date the same day. No pill on the two stage views in any of the three states `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/07a-29-routes-fr-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/07a-setlist-offline.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/07a-setlist-scene-offline.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/07a-song-scene-offline.png` | PASS |
| 15b | Use cases | "Pressing one then says it needs the network, as today, and nothing typed is lost", for the controls that read | Typed or opened each with the network failing and `onLine` true. Watched the bar search for 72 s | A take and the friends say "The latest data could not be loaded. Check the connection." The Deezer search of the edit form and the bar search say "The search could not be reached. Try again in a moment." What was typed stays `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/15-bar-search-42s.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/15-deezer-search.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/15-take-play.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0932/15-friends-past.png` | UNVERIFIABLE |

## Notes

- 4b. The app has no control that signs out, so the click cannot be driven. The erasure was seen only when the server ends the session.
- 6e. The finding of the previous run on `/api/instruments` is closed, because the spec now describes that request. This one is another.
  - When the network returns, the phone asks for every list twice. With nothing changed, the 66 answers are 304.
  - With a song renamed meanwhile, `songs` and `studies/overview` changed. `songs` answers 200, then 304, because its second request carries the new validator.
  - The second request for `studies/overview` leaves 57 to 128 ms after the first answer, measured on four returns, and still carries the old validator. So the server sends the whole list again, which did not change in between.
  - Inferred from `apps/pragma/site/src/lib/read-batch.adapter.ts`: a read keeps the validator it had when it joined the queue, and the second one joins before the first answer arrives.
  - The screen is right each time. The cost is one more download of that list. The raw output of the previous run holds the same double answer, and its report did not say so.
- 15b. The sentences tell of the connection or of the search, and not that the control needs the network. The keys and texts are those of `origin/main`, read in the code, which fits "as today". The spec does not quote the sentence it expects. The controls that write, such as the vote, the password, the calendar feed and the poster, do say "This needs the network. Check the connection, then try again." The free slots, read once online, showed that held answer with the pill.
- How it was run: the proxies also remove `Vary: Origin` and send the cache header of production, as in the earlier runs. Safari on an iPhone was not checked.

## Verdict: FAIL
