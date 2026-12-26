# Two members change the source tracks of one song and both changes are kept

## Who it is for

Band members who edit one mashup from two phones, one of them often with no
network. Today the last list to arrive replaces the other whole, and nobody is
told (review of PR #597, kept under `docs/features/meta/lessons-from-pr-597/`).

The operator's rule, 2026-12-26: « un truc à la git qui gère les 2, et qui
sinon prévient ». It is the concurrency invariant of
`docs/standards/04-backend-architecture.md`, section *Two changes to one thing*.

## Data shape

An update of a song that names `sourceTracks` also names the list its author
saw, as the Deezer track ids in order:

```ts
// PUT /api/songs/:id
{ sourceTracks: SourceTrackInput[]; sourceTracksSeen: string[] }
```

A body without `sourceTracksSeen` comes from the earlier bundle or from an
assistant, and is treated as today.

No new column and no new table.

## Behaviours

Each has one test that fails when the behaviour is false. Ada and Bob both saw
the list [A, B].

1. Ada's change and Bob's change are each read against the list their author
   saw, as additions, removals and a new order.
2. Different parts are merged. Ada reorders to [B, A] and Bob adds C: the song
   holds B, C and A, C staying right after the track it followed, as
   `mergeOrder` of `apps/pragma/domain/setlist-order.core.ts` places a song
   added to a setlist. It is the same whichever change arrives first.
3. A track one member removed stays removed, and a track the other added stays
   added.
4. The same part conflicts. Ada and Bob both reorder, to different orders: the
   later change is refused with 409 and the stored list is left as it is.
5. A merge that would hold more than `SOURCE_TRACKS_MAX` tracks is refused the
   same way.
6. A refused change reaches its author through the notice of a refused change
   the band without network already shows, with the song's name. No new
   sentence.
7. A change whose author saw the stored list is applied as it is sent, so a
   member alone sees nothing new.
8. The Spotify answers of the tracks that stay are kept, as
   `keepSpotifyAnswers` keeps them today.
9. The estimated duration follows the merged list unless a member typed one.
10. A change waiting on the disk carries the list its author saw when they
    saved, and is merged when the network returns.
11. The `save_song` tool of the assistants takes `sourceTracksSeen` too.
12. The wide event of the update says `song.source_tracks_merged` and
    `song.source_tracks_conflict`.

## Out of scope

- Two orders of one setlist, and two edits of one field of a row. They do not
  meet the invariant yet and wait for the operator's answer.
- The merge of two edits of one text.
