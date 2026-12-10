# Invariants of pragma, in `api/src/studies`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Study queue

- A member's songs to learn put the songs not ready first, then the lowest
  score, then the title.

Held by: `study-queue.core.test.ts` › lists one row per instrument I hold, not-ready first, then lowest score, then title

- The songs to learn show each song once.

Held by: `site/src/routes/catalog/catalog-page.core.test.ts` › keeps the queue order, one row per song with its instruments and its lowest score

- The songs to learn leave out a song that is ready.

Held by: `site/src/routes/catalog/catalog-page.core.test.ts` › leaves out a ready song, a song no longer in the catalogue and a song the search misses

## Concert readiness

- The next concert is the earliest concert after now. Practices do not count.

Held by: `concert-readiness.core.test.ts` › picks the earliest concert strictly after now and ignores practices

- Its songs are those of every setlist linked to it, each counted once.

Held by: `studies.controller.test.ts` › counts the songs of every setlist linked to the next concert, once each

- A song is ready when the mean score of its lineup is 7 or more.

Held by: `concert-readiness.core.test.ts` › is ready when the lineup mean is exactly the threshold

- One player of its lineup with no score keeps a song not ready.

Held by: `concert-readiness.core.test.ts` › is not ready with one silent player even when the others would carry the mean

- A song played with several lineups is ready only when each of them is.

Held by: `concert-readiness.core.test.ts` › is ready only when every lineup it is played with is ready
