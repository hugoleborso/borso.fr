---
date: 2026-12-26
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#588'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/pragma/api/src/songs/spotify-lookup-pass.repository.ts]
time-to-detect: hours
tags: [pragma, concurrency, testing]
zone: apps/pragma/api/src/songs/spotify-lookup-pass.repository.ts
recurs: none (the earlier concurrency entries are about seats and scratch folders, not a conditional write that compares the wrong column)
---

# The answer about ISRCs a song had left

## User impact

No member saw it. Production holds no song with ISRCs and no Deezer track
(measured, `scripts/db-read.sh`, 2026-12-26: 0 of the 132 songs with ISRCs).
An agent that saves a song through `save_song` with ISRCs alone could have.

| | Seen | Expected |
| --- | --- | --- |
| A save changes a song's ISRCs while the lookup pass waits on Spotify | The song keeps the Spotify track of the ISRCs it no longer has, dated as checked | The answer is dropped and the next pass asks about the new ISRCs |

Reproduced by the test `drops an answer about ISRCs a song with no Deezer
track left meanwhile`, which failed on the tree before the fix with
`spotifyTrackId: "track-1"`.

## Causal chain

- The song is exported to a playlist with a track that is not its recording.
  - The lookup pass recorded Spotify's answer after the save.
    - Why? The conditional write found the row unchanged.
      - Why? It compared the id, an empty answer, no source track and the Deezer track. The save changed none of them.
        - Why? The faulty line compared `deezer_track_id` alone, and both sides were null:

          ```ts
          sql`${songTable.deezerTrackId} IS NOT DISTINCT FROM ${answer.askedDeezerTrackId}`,
          ```

    - Why did the save not clear the answer itself? `dateOfTheStoredSpotifyAnswer` clears a date, and the date was still empty when the save ran.

## Root cause of occurrence

*Thought the Deezer track names what Spotify was asked about, actually Spotify
is asked about the ISRCs, and a song can hold ISRCs with no Deezer track.*

[ADR-2026-09-15T2023](../adr/2026-09-15T2023-spotify-track-ids-resolved-by-isrc-at-link-time.md)
says it: « Resolve the Spotify track once, by ISRC, when a song is linked ».
The claim was written in PR #588, where every song the pass met had come from a
Deezer pick, so the two always moved together.

## Detection failure causes

- **Typing:** the write took `askedDeezerTrackId`, a field of its own shape, so no type tied the claim to what was asked.
- **Local validation:** the race test of PR #588 changed the Deezer track during the fetch, the one case the claim held.
- **Review:** the two technical validations of PR #597 read `recordSourceTrackAnswer`, which compares the ISRCs, and not the older write beside it. The implementer of that slice logged the doubt as read and not reproduced, and no station took the line up before the merge.

## Countermeasure

The conditional write also requires the stored ISRCs to equal the asked ones,
the comparison `song-update.repository.ts` already makes. Every writer stores
`JSON.stringify` of the list, and no production row differs from that form
(measured, 0 of 132 hold a space). The new test passes, with the 12 others of
its file.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the pull request that adds this file, in its commit "drop a Spotify answer about ISRCs the song left meanwhile".

```diff
-export interface SpotifyAnswerWrite {
-  readonly songId: string;
-  readonly askedDeezerTrackId: string | null;
-export async function hasRecordedSpotifyAnswer(answer: SpotifyAnswerWrite)
+export async function hasRecordedSpotifyAnswer(songId: string, answer: SourceTrackAnswer)
+        eq(songTable.isrcs, JSON.stringify(answer.isrcs)),
```

Both writes of the pass now take the one shape that carries what was asked,
ISRCs included, so a third write cannot be handed the Deezer track alone.

**Proof it can fail:** with the `eq(songTable.isrcs, …)` line removed, the new
test fails, 1 of 13.

**Similar instances:** `grep -rn "IS NOT DISTINCT FROM" apps/pragma/api/src`
finds this write alone. `recordSourceTrackAnswer`, in the same file, already
compared the ISRCs.
