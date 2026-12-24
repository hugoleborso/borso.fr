# Invariants of mois-des-darons, in `api/src/boards`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Board

- Only its author writes on a board. Everyone else, an admin included, gets the
  answer of a board that does not exist, so no answer says that a draft does.
Held by: `boards.controller.test.ts` › answers a member and an admin alike as if it did not exist, and stays as it was
- A draft reaches its author alone.
Held by: `board-view.core.test.ts` › gives an admin the published and the waiting copies, never the draft
- A board is deleted with its copies, and never once one is published, even
  when an admin accepts it at the same instant.
Held by: `boards.controller.test.ts` › never deletes a board an admin has just published, nor publishes a deleted one
- A stored board that no longer reads as valid leaves the list and is reported.
  The others stay.
Held by: `boards.controller.test.ts` › leaves a board that no longer reads out, reports it, and keeps the others
- No log line holds a name, a title or a text of a board.
Held by: `boards.controller.test.ts` › tell the board, the copy and the outcome, and never a word of what it says

## Version of a board

- A version never changes once sent. The published one moves only when an admin
  accepts a later one.
Held by: `boards.controller.test.ts` › never moves the published copy while its author edits, proposes and is refused
- A waiting version reaches its author and the admins alone.
Held by: `boards.controller.test.ts` › saves and freezes what the author had on screen, and shows it to them and the admins alone
- A board has one waiting version at most, even when its author proposes from two
  devices at the same instant.
Held by: `boards.controller.test.ts` › keeps one copy waiting when an author proposes from two devices
- A board has one published version at most. Proposing, deciding and deleting each
  write the board row, so two of them at the same instant run one after the other.
Held by: `boards.controller.test.ts` › never publishes a copy its author is replacing, and keeps one that was accepted first
- A version is decided once.
Held by: `boards.controller.test.ts` › lets one of two decisions through
- A decision that comes too late gets one answer, the copy has changed, even when
  its author has deleted the whole board.
Held by: `boards.controller.test.ts` › never deletes a board an admin has just published, nor publishes a deleted one
- A board stored by an earlier release still reads. Changing a frozen board of
  that test means migrating the stored ones.
Held by: `boards.schema.test.ts` › still reads each board an earlier release stored, unchanged
