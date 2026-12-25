---
status: done
summary: The API reads each list of the band in one request, and every read route is in a collection or an exception with its reason, held by a test.
artifacts:
  - apps/pragma/domain/read-group.core.ts
  - apps/pragma/domain/setlist-tally.core.ts
  - apps/pragma/api/src/read-batch/read-group-coverage.test.ts
  - apps/pragma/api/src/read-batch/whole-band-reads.test.ts
  - apps/pragma/api/src/setlists/whole-band-setlists.controller.ts
  - apps/pragma/api/src/concert-registrations/concert-announcements.service.ts
  - apps/pragma/api/src/takes/whole-band-takes.service.ts
  - scripts/check-pure-modules-have-callers.sh
---

**Checked:** 294 core tests and 715 end-to-end tests pass on the files the change touches. Typecheck, oxlint and oxfmt are clean.

For the next slices:

- **Envelopes of the new reads:** `entries`, `breaks` (with `songsBefore`) and `votes` under `/api/setlists`, `items` for `/api/gear-items`, `lanes` and `clips` under `/api/sketches`, `takes`, `comments`, `overrides`, `changes`, `announcements`. `/api/members/instruments` answers `memberInstruments`, rows of `{ memberId, instrumentId }`, because the phone has the instruments.
- **`GET /api/setlists` has two new fields:** `sessionPlaces` (`{ sessionId, position }[]`), and `targetSongCount`. The plan does not name the second one. The phone cannot compute the vote budget without it. The answers of the assistant tools are unchanged.
- **`GET /api/takes` with no filter** now answers every take. It answered 400. Naming both a song and a session still answers 400.
- **For slice 2, `etag()`:** the poster address in `/api/concert-registrations/announcements` is signed again at each read (read in the code, not measured), so that list will not answer 304 while a concert has a poster. The other new lists have a fixed order.
- **For slice 6:** `selectLastScoredAt` stays in `api/src/setlists/voting.core.ts`, because the plan does not list it. The vote deck shows it, so the phone will need it.
- **Two groups to know:** `/api/sketches/:compositionId` answers lanes and clips, and is filed under `sketchLanes`. `registrations` is the only collection with no whole read, which the coverage test states.
- **For slice 3, one line to remove:** `scripts/check-pure-modules-have-callers.sh` refuses a pure module only tests read. `read-group.core.ts` has no other caller until slice 3 imports `BandCollectionName`, so this slice adds it to the written exceptions of that check. Remove the line with that import.
