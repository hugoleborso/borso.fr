# Archipel has a real game table on a computer

## Goal

A friend who plays Archipel on a computer sees the board large, the opponents
with their whole names and the log at all times. Measured on 2026-12-23 at
1440 x 900, the game sits in a 512 px column and the rest of the screen is
empty wood. This spec replaces, for the running game only, the core-game scope
line that left desktop layouts at "it works".

The operator chose this layout over a widened phone column on 2026-12-23.

## Behaviours

The wide table is the running game, played or watched, on a window at least
1024 px wide (Tailwind's `lg`).

1. The wide table uses the whole width of the window, in two columns. The board
   is on the left and takes all the width and height the other parts leave. A
   352 px column is on the right, 288 px on a window narrower than 1280 px, so
   that the build tiles of a sea and cities game hold their icon and number.
2. The right column stacks one panel per opponent, one under the other, in the
   order of the phone. A spectator sees every seat there. Each panel shows the
   whole nickname, cut with an ellipsis only when the panel is too narrow.
3. Pressing a panel opens the same seat detail as on the phone, inside the
   right column, under the panels. It closes the same ways.
4. The log fills the rest of the right column, always open. It has the filters
   and the reactions tab of the phone's log sheet, no close button, and it
   scrolls inside itself. A refused action shows there with its sentence. While
   the phone's strip would show that refusal, it stays above the list, whatever
   the filter and the scroll, and the list does not repeat it.
5. The barbarian track of a cities game is in the right column, between the
   panels and the log.
6. The hand and the build tiles, or whatever replaces the build tiles at that
   moment, share one row under the board, hand on the left. The improvement
   row of a cities game is above them.
7. The one-line log strip is gone, because the log is open. The buttons beside
   it (skip, cancel, reactions) stay, at the right end of the row of the hand.
   Since [the table-feel spec](../../table-feel/spec/spec.md), only the
   reactions button is there. Skip and cancel float over the board.
8. Replaced by behaviours 10, 12 and 13 of
   [the table-feel spec](../../table-feel/spec/spec.md). The confirm bar, the
   trade tray and a rush offer float over the edge of the board, so nothing
   changes its size.
9. Narrowing or widening the window across 1024 px switches the layout at once
   and keeps the trade draft, the chosen build and the pending action.
10. The page never scrolls, at 1024 x 768, 1280 x 720 and 1440 x 900, in a
    classic game, a cities game and a rush game.
11. Below 1024 px nothing changes: same order, same sizes, same log strip.
12. From 1024 px, a sheet that rises from the bottom (steal, discard, menu, log)
    is centred and at most 512 px wide, instead of the whole window. The
    sheet is shared, so the sheets of the lobby and the other screens follow.

13. At every width, the trade tray shows every card of an offer, commodities of
    a cities game included, on both its lines. Validation found that a
    player could accept an offer without seeing its paper, cloth or coin.

## Decisions taken

- The menu keeps its log button on the wide table. It opens the same sheet.
- The table-feel spec adds the bank to the right column, and larger cards,
  build icons and round buttons from 1024 px.
- The reactions button is always in the row of the hand on the wide table, even
  while a confirm bar or a trade tray hides it on the phone.
- Every size keeps the same actions. The wide table adds no rule, no route and
  no visible text.

## Out of scope

- Home, lobby, groups, history, settings, victory and replay screens, which
  stay a centred column. Only the width of their sheets changes.
- Keyboard shortcuts.
- Phones held sideways, narrower than 1024 px.
