# Invariants of pragma, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Instrument family

- A harmonic instrument carries chords. A percussive or vocal one covers a gap
  without holding harmony, so a transition ranks it behind as support.

Held by: `domain/transition.core.test.ts` › names the percussive and vocal keepers as support, behind the harmonic ones

- An instrument of the other family neither covers a transition nor supports
  it.

Held by: `domain/transition.core.test.ts` › leaves an instrument of the other family out of both lists

## Lineup

- One member can hold two instruments on one song. A lineup saved before that
  was possible still reads, as a list of one.

Held by: `domain/lineup.core.test.ts` › lifts a single instrument id written before one member could hold two

- A setlist entry's lineup changes only the members it names. Every other
  member keeps the song's usual part.

Held by: `domain/lineup.core.test.ts` › keeps default members not mentioned in the override

- A member holding two instruments on a song counts once per instrument, the
  grain mastery is scored at.

Held by: `domain/lineup.core.test.ts` › answers one pair per instrument held

- Deleting a member removes them from every song's usual lineup and from every
  setlist entry's lineup.

Held by: `api/src/members/members.controller.test.ts` › scrubs the member from every song default lineup and setlist entry override on delete

## Gear status

- A new gear item starts as to find.

Held by: `domain/gear-status.core.test.ts` › starts an item at to find

- An item names the member who has it only when its status is have.

Held by: `domain/gear-status.core.test.ts` › holds a member only when the status is have

- A tap moves an item from to find, to asked of the venue, to held by the
  member who tapped, then back to to find.

Held by: `domain/gear-status.core.test.ts` › moves a tapped item from to find to the venue, to the tapper, then back to find

## Derived read root

- A screen that reads data drawn from another part of the app refreshes when
  that other part is written.

Held by: `api/src/realtime/derived-read-roots.test.ts` › lists in a slice’s row every slice its services and repositories read

- A write that cascades into another part, such as deleting a song, also
  refreshes the screens that read that part.

Held by: `api/src/realtime/derived-read-roots.test.ts` › lists the writer in the row of every slice a write cascades into

## Stale message

- A tab that does not recognise what a newer server says was written
  refreshes everything, so a newer server is never missed.

Held by: `site/src/lib/live-invalidation.core.test.ts` › reads a root this tab does not know as everything, so a newer API is never missed

## Written root

- Every write route says what it writes, so a new feature cannot ship writes
  that leave other members' screens stale.

Held by: `api/src/realtime/stale-scope-coverage.test.ts` › decides every write route, so a new slice cannot ship without saying what it writes

- A write through the assistant announces only what that tool's routes touch,
  not everything.

Held by: `api/src/mcp/mcp-stale-scope.test.ts` › sends the roots a writing tool’s routes touch, not everything

## Read batch

- A batch carries at most as many reads as the database has connections.

Held by: `api/src/read-batch/read-batch.controller.test.ts` › answers ten reads at once, as many as the database pool holds
Held by: `domain/read-batch.core.test.ts` › holds as many reads as the database pool has connections, and two batches in flight

- Each read in a batch answers in order, exactly as it would answer alone.

Held by: `api/src/read-batch/read-batch.controller.test.ts` › answers three reads in order, each with the body its own GET answers

- Each read in a batch passes the same sign-in check as a lone read.

Held by: `api/src/read-batch/read-batch.controller.test.ts` › fails only the gated read when the batch carries no cookie

- One read that fails fails only its own answer. The others still answer.

Held by: `api/src/read-batch/read-batch.controller.test.ts` › answers 500 for a read that throws while the others answer 200
Held by: `api/src/read-batch/read-batch.controller.test.ts` › fails only the gated read when the batch carries no cookie

- A tab keeps at most two read requests in flight. A write never waits behind
  them.

Held by: `site/src/lib/read-batch.adapter.test.ts` › hold a third group until one of the two answers
Held by: `site/src/lib/read-batch.adapter.test.ts` › let a write through at once, beside two reads in flight

- A failed read is tried again once, a second later, and a failure is
  reported once.

Held by: `site/src/lib/read-batch.adapter.test.ts` › try a read twice at most
Held by: `site/src/lib/read-batch.adapter.test.ts` › retries a refused batch once, a second later, as one batch
Held by: `site/src/lib/queries/streaks.queries.test.tsx` › reports a failed read once, after the app client has spent its retry

## Flame

- A day counts for a member when they opened the app that day, or when a
  practice or a concert is dated that day.

Held by: `api/src/streaks/streaks.core.test.ts` › lights a member’s day and the band’s from the member opening the app
Held by: `api/src/streaks/streaks.controller.test.ts` › counts every member’s day when a session is dated today

- Today never breaks the flame. Until today counts, the flame runs up to
  yesterday.

Held by: `domain/practice-flame.core.test.ts` › keeps a run ending yesterday alive while today is still open
Held by: `domain/practice-flame.core.test.ts` › bridges a gap that ends yesterday while today is open (Q-A)

- Each Monday-to-Sunday week has three jokers. A missed day spends one, and a
  fourth missed day in one week ends the flame.

Held by: `domain/practice-flame.core.test.ts` › bridges a gap that crosses a Monday with each week’s own jokers
Held by: `domain/practice-flame.core.test.ts` › ends the flame on a fourth missed day in one week

- A gap is bridged whole or not at all, so no joker is spent on a gap that
  ends the flame anyway.

Held by: `domain/practice-flame.core.test.ts` › spends no joker on a gap it cannot bridge whole
Held by: `domain/practice-flame.core.test.ts` › leaves the days of a gap it could not bridge missed

- The jokers left this week are three minus the jokers spent since Monday.

Held by: `domain/practice-flame.core.test.ts` › counts jokers left this week from the jokers spent since Monday

- The week's timeline marks the same joker days the jokers count spends, so
  the two cannot disagree.

Held by: `domain/practice-flame.core.test.ts` › marks each day of today’s week active, joker, open or future, and the session days
Held by: `domain/practice-flame.core.test.ts` › shows only this week’s days of a bridged gap that crosses the Monday

- The band flame counts a day when any current member is active. It has no
  joker, so its first missed day ends it.

Held by: `domain/practice-flame.core.test.ts` › ends the band flame on its first missed day, with no joker
Held by: `api/src/streaks/streaks.core.test.ts` › counts a band day when any one member opened the app

- A deleted member's days no longer count for the band.

Held by: `api/src/streaks/streaks.core.test.ts` › ignores the presence of a member who was deleted

- Home shows both flames in one chip, and a tap opens the streak sheet.

Held by: `site/src/routes/home/HomePage.test.tsx` › puts one chip with both flames on the title line, and a tap opens the streak sheet

## Tonality

- A song's key is read from its first and last recognisable chord. A slash
  chord gives only its root.

Held by: `domain/tonality.core.test.ts` › reports the root only for slash chords

- When nothing reads as a chord, the key stays empty for the reader to fill in
  by hand.

Held by: `domain/tonality.core.test.ts` › returns null for both ends when nothing parses as a chord

## Transition

- A transition is covered when at least one member keeps a harmonic
  instrument across both songs, and risky otherwise.

Held by: `domain/transition.core.test.ts` › covers the gap when somebody keeps a harmonic instrument across both songs
Held by: `domain/transition.core.test.ts` › calls the transition risky when nobody keeps a harmonic instrument

- Members keeping only a percussive or vocal instrument are listed as
  support, after the harmonic carriers.

Held by: `domain/transition.core.test.ts` › names the percussive and vocal keepers as support, behind the harmonic ones

- Songs are compared instrument by instrument, so a member who keeps one of
  two instruments still carries the transition.

Held by: `domain/transition.core.test.ts` › counts a member holding two instruments as a carrier through either of them

- A member sitting the second song out keeps nothing.

Held by: `domain/transition.core.test.ts` › treats a member sitting the second song out as keeping nothing
