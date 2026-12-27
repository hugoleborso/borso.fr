# Two members change the source tracks of one song and both changes are kept

## Who it is for

Band members who edit one mashup from two phones, one of them often with no
network. Without this feature the last list to arrive replaces the other whole,
and nobody is told (review of PR #597, kept under `docs/features/meta/lessons-from-pr-597/`).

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
assistant, and its list replaces the stored one.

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
   `keepSpotifyAnswers` keeps them.
9. The estimated duration follows the merged list unless a member typed one.
10. A change waiting on the disk carries the list its author saw when they
    saved, and is merged when the network returns.
11. The `save_song` tool of the assistants takes `sourceTracksSeen` too.
12. The wide event of the update says `song.source_tracks_merged` and
    `song.source_tracks_conflict`.

## The two other places, aligned on the operator's word

The operator, 2026-12-26: « oui aligne ». It replaces the sentence "Between two
orders, the last to arrive wins" of behaviour 10 of
`docs/features/pragma/the-whole-band-without-network/spec/spec.md`.

An update names what its author saw of each part it changes, and the data
shape is the implementer's to name before the code, on the model of
`sourceTracksSeen`. A body that names nothing seen comes from the earlier
bundle or from an assistant, and is applied as it is sent.

13. Two orders of one setlist. Ada and Bob both saw the order [A, B, C] and
    reorder it differently: the later change is refused with 409 and the stored
    order is left as it is. An order and an addition or a removal still merge.
14. An order whose author saw the stored order is applied as it is sent.
15. The same field of one row, for every list of the band. Ada and Bob both
    saw the artist "Volt" on a song and each types another: the later change is
    refused with 409 and the stored value is left as it is.
16. Two different fields of one row are both kept.
17. A change that types the value the row already holds is applied, and
    nobody is told.
18. A refused change of 13 and 15 reaches its author through the notice of a
    refused change, with the name of the thing and what they had typed. No new
    sentence.
19. A change waiting on the disk carries what its author saw when they opened
    the form they saved, or at the tap for a change made in one tap.
20. The tools of the assistants that update a row take what the assistant read,
    the same way.
21. The wide event of a refused update says which part conflicted.
22. A refused change sent again names what its author's phone shows when it is
    sent, in place of what they saw first. Ada's title of a task is
    refused over Bob's, her phone shows Bob's, and Cleo types another: sent
    again, Ada's change is refused with 409 and the stored value is left as it
    is. Sent again from a phone that shows Cleo's value, it is applied.

## Out of scope

- The merge of two edits of one text: two members who change one text field
  conflict, by behaviour 15.
- The other applications. Each takes the rule into its invariants when a test
  holds it there.
