---
date: 2026-12-26
introduced-at: implementation
detected-at: local
severity: high
related-pr: '#597'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/pragma/site/src/lib/band/kept-row-fields.test.ts, apps/pragma/site/src/lib/band/band-lists.core.ts, apps/pragma/site/src/lib/queries/change-request-body.core.ts]
time-to-detect: hours
tags: [pragma, offline, tanstack-query, testing]
zone: apps/pragma/site/src/lib/band/band-lists.core.ts
recurs: none (the offline entries are about requests at the function's seats, not a kept row older than its type)
---

# The row the phone kept from before a field existed

## User impact

Three faces of one cause, all met on 26 December while PR #597 added
`sourceTracks` to a song.

| | Seen | Expected |
| --- | --- | --- |
| A phone opens the build that adds the field, on songs kept by the build before | Every screen that draws a cover throws `TypeError` reading `length`. Caught by an implementer before the merge | The song is drawn with no source track |
| The same, for a change waiting on the disk and for a refused change shown again | The catalogue throws. Caught in the merge with the band without network | The same |
| A song created with no network on the earlier build, whose answer was lost, is sent again on the new one | The API answers 422 `idempotency-key-reused`, and the member reads "The server refused a change." In production from 17:12, found by the review this sweep asked for | The retry carries the body of the first send and the song is confirmed |

The two builds reached `main` 57 minutes apart (measured on the commit dates).
Whether a phone held a waiting create across them is unknown.

## Causal chain

- A screen reads `song.sourceTracks.length` on a row that has no such field.
  - The row came from the phone's kept copy, written by the build before.
    - Why is it there? Since `00b9447ca`, `reopenKeptReads` rewrites the buster of a kept copy, so a kept read survives a build where TanStack Query would discard it.
    - Why does the type not say so? A kept list is read as `KeptList<Row>`, the row type of the build that reads it.
      - Why did the first patch not hold? `fillFieldsAddedSince` took any list, and the reopen path called it for songs alone:

        ```ts
        if (readBandListName(queryKey) !== 'songs') return state.data;
        ```

      - PR #588 had met the same on a setlist kept without `spotifyPlaylist`, and guarded one page with `?? null`.
- A retried create carries another body.
  - The fill was written into the waiting change itself, and the request spread the row as drawn, fill included.

## Root cause of occurrence

*Thought a row read from the phone has the shape of the row type, actually it
has the shape of the build that wrote it, and nothing related the two.*

The persister's own rule is to drop a copy of another build:
`@tanstack/query-persist-client-core`, `persist.ts`, compares the kept `buster`
and removes the client on a mismatch. This code keeps the copy on purpose, so
that the band opens with no network after an update, and took on the migration
the library avoids.

## Detection failure causes

- **Typing:** with a required column added to a band row, the only error was the default of a new row. Nothing spoke of kept rows (measured by adding `effort` to tasks).
- **Local validation:** with the fill disabled, the tests of the earlier copy still passed. Only a test that opens the catalogue failed.
- **Review:** the body of a waiting create was asserted by a test that expected the changed body, and the plan's rule, "A request function keeps its body for a given transaction", had no test.

## Countermeasure

Every band list is filled when the phone reopens its kept rows. Setlists
declare `spotifyPlaylist`. A request reads only the fields the change or the
original row holds, so a fill is drawn and never sent. Verified by the core
suite, 7,243 tests, and by a test that sends each list's insert and update as
the change carried it.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the pull request that adds this file, in its commit "send a
waiting change with the body it was kept with".

```diff
+export const FIELDS_ADDED_SINCE_KEPT = {
+  setlists: () => ({ spotifyPlaylist: null }),
-  const row = type === 'delete' ? original : modified;
+  const row = Object.fromEntries(drawn.filter(([field]) => field in original || field in changes));
```

`kept-row-fields.test.ts` computes every required field of every band row from
the API's types. They must equal the written list of what kept rows hold, less
what `FIELDS_ADDED_SINCE_KEPT` fills, and each fill must fit its row type.

**Proof it can fail:** with a required `effort` added to tasks, `tsc` fails at
`kept-row-fields.test.ts` and names `effort`. Declaring its fill clears it, and
a fill of the wrong type fails the second check.

**Similar instances:** `earlier-copy.core.ts` fills `targetSongCount` and
`sessionPlaces` by hand for the copy of the earlier outbox. A field whose type
changes is not caught, and a row answered by an API older than the site during
a deploy is not filled.

| Way | Run | Result |
| --- | --- | --- |
| a row answered by an API of another version than the site, in [the site trusted a type that had read no answer](./the-site-trusted-a-type-that-had-read-no-answer.md) | `grep -n "response.json()" apps/pragma/site/src/lib/queries/songs.queries.ts` at `d3ebba2a3` | passes |
