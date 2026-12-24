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
8. A single write refused alone goes back to what it was, as before, in the three applications. Messages do not change.
9. `Fil` in Mois des darons is one list on a phone and on a computer, with each day's band above its successes on a phone. It looks as it did, and the `[screen-fits]` hook is silent on it.
10. In the vote of Mois des darons, a network failure message leaves as soon as the member types another number, and does not come back until another attempt fails.

## Out of scope

- An overview of Talos read again while a write is pending can show a count off by one until the next read, as before.
- The sizes a screen must fit, asked of the operator.
