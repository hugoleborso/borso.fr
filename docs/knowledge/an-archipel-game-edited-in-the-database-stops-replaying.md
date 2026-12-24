---
summary: 'An archipel game is its action log replayed, so a `psql` edit of the snapshot answers 500 `Record N was refused`; keep log and snapshot together, and name the dev database with `local-postgres.sh url archipel dev`.'
triggers:
  commands:
    - '\bgame_action\b'
    - 'archipel_dev_'
    - 'local-postgres\.sh url archipel'
  output:
    - 'Record \d+ was refused'
---

# An archipel game edited in the database stops replaying

Validators and implementers of PR #556 and PR #563 met this wall again and again.

- `game_action` holds every move, and the replay, the statistics and some
  reads rebuild the game from it. A snapshot whose hands, dice or point target
  were changed by hand no longer matches, so the reducer refuses the first
  record that needs the old state. The dev server log says
  `Record 19 was refused: insufficient-resources`, and the screen says the game
  cannot be loaded.
- An older snapshot put back keeps its later rows. Delete the `game_action`
  rows after its revision in the same edit.
- A pending decision written into the snapshot is ignored unless the phase is
  `awaiting-decisions` too.
- Use an edited game for the one row it was made for. Read history, statistics
  and replay on a game that was played.

The seed holds no finished game. The shortest way to one is a game against
bots with the shortest turn timer, which plays your own seat too.

`scripts/local-postgres.sh url archipel` prints the test database. The running
dev server uses the one `scripts/local-postgres.sh url archipel dev` prints
from the checkout that started it.

A seat with no sign of its player for 30 seconds is absent, and a robot then
plays it (`TAKEOVER_GRACE_MILLISECONDS` in
`apps/archipel/domain/rules/deadline.core.ts`). Read a prepared game in one go,
or prepare it again before each check.
