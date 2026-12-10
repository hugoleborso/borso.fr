# Invariants of pragma, in `api/src/studies`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Study queue

- A member's songs to learn put the songs not ready first, then the lowest
  score, then the title.

Held by: `api/src/studies/study-queue.core.test.ts` › lists one row per instrument I hold, not-ready first, then lowest score, then title

- The songs to learn show each song once and leave out a song that is ready.

Held by: `site/src/routes/catalog/catalog-page.core.test.ts` › keeps the queue order, one row per song with its instruments and its lowest score
Held by: `site/src/routes/catalog/catalog-page.core.test.ts` › leaves out a ready song, a song no longer in the catalogue and a song the search misses

## Concert readiness

- The next concert is the earliest concert after now. Practices do not count.

Held by: `api/src/studies/concert-readiness.core.test.ts` › picks the earliest concert strictly after now and ignores practices

- Its songs are those of every setlist linked to it, each counted once.

Held by: `api/src/studies/studies.controller.test.ts` › counts the songs of every setlist linked to the next concert, once each

- A song is ready when every player of its lineup has a score and their mean
  is 7 or more. One player with no score keeps it not ready.

Held by: `api/src/studies/concert-readiness.core.test.ts` › is ready when the lineup mean is exactly the threshold
Held by: `api/src/studies/concert-readiness.core.test.ts` › is not ready with one silent player even when the others would carry the mean

- A song played with several lineups is ready only when each of them is.

Held by: `api/src/studies/concert-readiness.core.test.ts` › is ready only when every lineup it is played with is ready
