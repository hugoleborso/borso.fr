# Invariants of pragma, in `site/src/routes/sessions`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Practice mode

- Practice mode is offered only for a practice, on its own day in Paris, once
  its setlists hold a song.

Held by: `site/src/routes/sessions/practice-mode.core.test.ts` › offers practice mode on the practice day when its setlists hold a song
Held by: `site/src/routes/sessions/practice-mode.core.test.ts` › refuses a concert, an empty setlist and any other day

- The songs follow the session's setlists in order, then each song's place in
  its setlist.

Held by: `site/src/routes/sessions/practice-mode.core.test.ts` › follows the setlists in the session order, then each entry position

- Moving between songs writes nothing to the server, so two phones in one
  practice move on their own.

Held by: `site/src/routes/sessions/PracticeModePage.test.tsx` › starts on the first song, and Next song moves on without writing to the server

- A song position saved on another day is ignored.

Held by: `site/src/routes/sessions/practice-mode.core.test.ts` › ignores a position stored on another day

- When the current song leaves the setlist, the following one becomes
  current.

Held by: `site/src/routes/sessions/practice-mode.core.test.ts` › makes the following song current when the stored one was removed

## Gear page

- Items are grouped as to find, asked of the venue, then had. A group with no
  item is hidden.

Held by: `site/src/routes/sessions/gear-page.core.test.ts` › lays every item out in sections to find, asked of the venue, then had, in list order
Held by: `site/src/routes/sessions/gear-page.core.test.ts` › keeps what the signed-in member has under Moi, counts and empty sections included

- Copying the list of an earlier concert is offered only on an empty list,
  and only when an earlier concert holds items.

Held by: `site/src/routes/sessions/gear-page.core.test.ts` › offers Reprendre only on an empty list with an earlier concert to copy

- Only a concert has a gear list. A practice never asks for gear.

Held by: `site/src/routes/sessions/SessionGearPage.test.tsx` › shows the missing session notice for a practice, which holds no gear
Held by: `site/src/routes/sessions/SessionDetailPage.test.tsx` › asks for no gear, since only a concert holds a gear list
