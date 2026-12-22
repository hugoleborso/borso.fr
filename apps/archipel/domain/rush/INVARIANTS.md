# Invariants of archipel, in `domain/rush`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder,
and a path is relative to `apps/archipel/`.

## Rush

- A rush leaves setup live, with no turn, and its first roll falls one clock
  after the last setup road.
Held by: `rush-clock.core.test.ts` › leaves setup live, without a turn, with the roll one clock after the last road
- Each roll pays every seat at once and sets the next roll one clock later.
Held by: `rush-clock.core.test.ts` › pays every seat at once, opens the next interval and sets the next roll
- The clock rolls only the interval still open, so a repeated or late clock
  record is refused.
Held by: `rush-clock.core.test.ts` › is refused in a classic game, while paused and for an interval already rolled
- The reducer never draws a rush roll: a clock record without the server's dice
  cannot be applied.
Held by: `rush-clock.core.test.ts` › throws when the clock record lacks the dice the server must draw
- The roll comes at once when every human seat has voted done, whatever bots
  and taken over seats do.
Held by: `rush-vote.core.test.ts` › brings the roll to now once every human seat voted, bots and taken over seats aside
- Only a human seat votes, so the screen counts the votes against the human
  seats alone.
Held by: `rush-vote.core.test.ts` › counts only the human seats as voters, bots and taken over seats aside
- A seat votes done once between two rolls.
Held by: `rush-vote.core.test.ts` › is refused twice in one interval, and open again after the roll
- Every seat builds between two rolls, with no turn to wait for.
Held by: `rush-handlers.core.test.ts` › lets every seat build between two rolls, with no turn to wait for
- Two seats building on one spot, the first record wins and the second keeps
  its cards.
Held by: `rush-handlers.core.test.ts` › gives a contested corner to the first record and refuses the second, cards kept
- Every live offer closes at the next roll.
Held by: `rush-handlers.core.test.ts` › closes every live offer at the next roll
- A rush offer is taken as is or refused, never countered.
Held by: `rush-handlers.core.test.ts` › refuses a counter-offer, which rush has not
- A seat plays at most one development card between two rolls.
Held by: `rush-handlers.core.test.ts` › plays one card per seat between two rolls, and each seat has its own
- A development card bought between two rolls waits for the next roll.
Held by: `rush-handlers.core.test.ts` › waits for the next roll to play a card bought in this interval
- Only a seven pauses the game. It waits for the discards, then the blocker
  and the steal, and the clock restarts whole once they are done.
Held by: `rush-handlers.core.test.ts` › waits for the discards, then the blocker and the steal, then restarts the clock
- The right to move the blocker on a seven passes to the next seat after each
  seven.
Held by: `rush-handlers.core.test.ts` › gives the right to move the blocker to the next seat after each seven, round the table
- A decision no seven raised, such as the blocker move of a knight, leaves the
  clock running. The seat that owes it answers before its next action, its
  vote included, and the other seats play on.
Held by: `rush-handlers.core.test.ts` › leaves the clock running for a knight, whose seat moves the blocker before its next action
- Each seat answers its own decisions, whatever the others owe.
Held by: `rush-handlers.core.test.ts` › lets two knights wait on their own seats, each answering its own
- A decision left without an answer falls due after the grace delay of an
  absent seat, and an action of another seat does not push it back.
Held by: `rush-handlers.core.test.ts` › settles a decision left without an answer after the delay of an absent seat, counted once
- Each step of a decision has a whole delay.
Held by: `rush-handlers.core.test.ts` › gives each step of one decision a whole delay
- A decision a seven raises has the same delay, whole again at each step, though
  the roll clock is stopped.
Held by: `rush-handlers.core.test.ts` › gives each seat a seven awaits its own delay, whole again at each step and never pushed back by another
- A connected player who ignores the decision a seven raised does not hold the
  pause. A bot settles it after the delay and the clock restarts.
Held by: `api/src/play/due-work.core.test.ts` › has bots settle a seven connected rush players ignore, one delay per step, then ends the pause
- A seven sets aside the decisions still owed, and gives them back with a new
  delay once it is settled.
Held by: `rush-handlers.core.test.ts` › pauses while a knight waits, sets its move aside and gives it back once the seven is settled
- That new delay is whole even for the seat that has just settled the seven.
Held by: `rush-handlers.core.test.ts` › gives a decision set aside a whole delay again, even to the seat that settled the seven
- A seat wins on the record that takes it to the target, the acting seat first,
  then the others clockwise from it.
Held by: `rush-victory.core.test.ts` › crowns the acting seat first, then the others clockwise from it
- Replaying a rush game's log from its first state gives back the same state.
Held by: `rush-handlers.core.test.ts` › plays from the lobby to a winner and replays to the same final state
- Every seat of a live rush finds the vote that ends the interval among its
  legal actions, and no seat finds it outside a rush.
Held by: `domain/rules/legal-actions.core.test.ts` › lists the vote that ends a rush interval to every seat, and never outside a rush
