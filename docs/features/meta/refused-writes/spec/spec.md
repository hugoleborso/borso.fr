# A refused write takes back only its own change

## Goal

A member of Pragma, Talos or Last Loop Lepin who makes two changes in a row keeps the second on screen when the server refuses the first. Today the refusal puts back the whole list as it was before both, and the accepted change stays missing until the next read. Two small defects of Mois des darons found by the same sweep ship with it.

The sweep's rows are in [`inventory.md`](../../lessons-from-pr-574/inventory.md), and the cause in [the dantotsu](../../../../dantotsus/a-failed-write-that-took-the-next-ones-with-it.md).

## Behaviour

1. In Pragma, two tasks are added in a row and the server refuses the first. The list ends with the second alone.
2. The same holds when the refused change is an edit, a delete or a new order, and when the later one touches the same row on another field.
3. Two changes of one field are both refused. The screen ends on the value before the first.
4. A refused change followed by an accepted change to the same value keeps that value.
5. A counter of Talos, such as the drafts ready to send, keeps the later change when an earlier one is refused.
6. After a refusal that asks for a new read, the read waits until no write of the same kind is pending, so it never takes a waiting change off the screen.
7. A refused comment on a transition of Pragma that was never read leaves the screen.
8. A single write refused alone goes back to what it was, as before, in the three applications. The wording of messages does not change.
9. `Fil` in Mois des darons is one list on a phone and on a computer, with each day's band above its successes on a phone. It looks and scrolls as it did, and the `[screen-fits]` hook is silent on it.
10. In the vote of Mois des darons, a network failure message leaves as soon as the member types another number, and does not come back until another attempt fails.
11. In Pragma's tasks, setlists, mastery, inspirations, bars and members, a refusal shows its message in words, alone or when another change was sent after it.
12. In Pragma, a task, a bar or a member being typed stays as typed when the one saved before it is accepted. A task typed and put aside is kept.
13. In Pragma, a page reloaded while a write waited reads the server again, and never keeps the refused value as fresh.
14. On a computer, no row shows through `Copy order` on the order of a setlist.
15. In a setlist of Pragma, `Undo` after a removal puts the song and every break back where they stood, on the screen at once and on the server, whichever other removal was refused meanwhile. Pressed before the removal is refused, it adds no second song.
16. A song whose removal is refused is no longer announced as removed.
17. The menu and the rename field of a setlist keep their place and width after a refusal, at every width.
18. A row dropped on the order of a setlist, or in the list of instruments, stays where it was dropped, with no jump.
19. A clip dropped on the timeline of a sketch goes to the lane that is lit, at the time where it was held, and is in view. It stays in view while it is held. The timeline itself scrolls along the time only, and the page scrolls when a lane is off the screen.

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
- The sizes a screen must fit, asked of the operator.
