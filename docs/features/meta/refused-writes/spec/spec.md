# A refused write takes back only its own change

## Goal

A member of Pragma, Talos or Last Loop Lepin who makes two changes in a row keeps the second on screen when the server refuses the first. Before, the refusal put back the whole list as it was before both, and the accepted change stayed missing until the next read. Two small defects of Mois des darons found by the same sweep ship with it.

The sweep's rows are in [`inventory.md`](../../lessons-from-pr-574/inventory.md), and the cause in [the dantotsu](../../../../dantotsus/a-failed-write-that-took-the-next-ones-with-it.md).

PR #582 rebuilt how Pragma stores its writes while this change was open. Its rule for a refusal is the one kept here, now shared by the three applications.

## Behaviour

1. In Talos and Last Loop Lepin, two changes are made in a row and the server refuses the first. The later change never leaves the screen, and the refused one comes back once both are answered.
2. The same holds in Pragma, as PR #582 shipped it.
3. Two changes are both refused. The screen ends on what the server holds.
4. A counter of Talos, such as the drafts ready to send, ends on the count of the server.
5. A single write refused alone goes back to what it was, as before, in the three applications. No wording changes.
6. `Fil` in Mois des darons is one list on a phone and on a computer, with each day's band above its successes on a phone. It looks and scrolls as it did, and the `[screen-fits]` hook is silent on it.
7. In the vote of Mois des darons, a network failure message leaves as soon as the member types another number, and does not come back until another attempt fails.
8. In a setlist of Pragma, `Undo` after a removal puts the song and every break back where they stood, on the screen and on the server, whichever other removal was refused meanwhile. Pressed before the removal is refused, it adds no second song. One request puts the song back: it names the songs and breaks that stood before it, and the server places it after them. A refused removal stops offering its `Undo`.
9. A row dropped on the order of a setlist, or in the list of instruments, stays where it was dropped, with no jump. The proposal order of a vote being closed does too.
10. A clip dropped on the timeline of a sketch goes to the lane that is lit, at the time where it was held, and is in view. It stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen.
11. On a phone, no row of Pragma shows through the buttons at the bottom of the page.

## Out of scope

- An overview of Talos read again while a write is pending misses that write until the next read, as before.
- The time axis of a sketch, which scrolls sideways. The branch `claude/screens-as-component-tests-179808611916425` rewrites that rule for every screen of Pragma.
- The « API 500 » of the admin corrections of Last Loop Lepin, and the identifiers a screen reader hears when a row of Pragma is dropped. Both are older and need new wording, which is the operator's call.
- `Add to catalogue` on a sketch, which moves when its own refusal shows. It is older.
- What is typed in the same sheet after Save, before the server answers. The sheet closes on the saved text, as before.
- Where a setlist's refusal is written. It sits above the first song, so it is out of sight on a phone when the member acts low in a long list. It is older, and its place is the operator's call.
- The setlist dialog of a session opened for the first time while a detach waits. It reads the state before the detach, as before.
- A song removed a second time while its `Undo` is still being stored. The server does not know it under that name yet, so it refuses, the song stays and the message says so, as before.
- A clip of a sketch refused by an error that is not a conflict. It goes back and the screen says nothing, as before. It needs new wording, which is the operator's call.
- A break and its song drawn one frame apart on a removal or an `Undo`.
- Fitting screens in 375 by 540. PR #574's session does it on a branch of its own.
