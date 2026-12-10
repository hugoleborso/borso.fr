# Invariants of borsouvertures, in `site/src/review`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Daily plan

- Due cards come first, then new cards in deck order.

Held by: `site/src/review/daily-plan.core.test.ts` › puts due cards first, by due instant then by id, and leaves out a card due later
Held by: `site/src/review/daily-plan.core.test.ts` › offers the first new cards in deck order, up to the limit, when nothing was reviewed

- New cards stop at the reader's daily limit, from 0 to 30, minus the cards
  already introduced today.

Held by: `site/src/review/daily-plan.core.test.ts` › takes the cards introduced today off the limit
Held by: `site/src/review/daily-plan.core.test.ts` › offers no new card at a limit of 0 and every card at a limit of 30

- A card of a personal deck is never one of the new cards, so adding lines
  never eats the daily limit.

Held by: `site/src/review/daily-plan.core.test.ts` › come up from the day after the line was added, outside the new card limit

## Due

- A card is due on a calendar day of the device, not at an instant.

Held by: `site/src/review/daily-plan.core.test.ts` › counts a card as due on the calendar day of the device, not at the instant

## New

- A card stops being new at its first review, on any device, and counts
  against the daily limit on that day only.

Held by: `site/src/review/daily-plan.core.test.ts` › counts a card on the day of its first review only, whichever device made it

## Retention

- A review counts only when the card had been seen before and was due, so a
  first review or a review ahead of its day changes nothing.

Held by: `site/src/review/retention.core.test.ts` › does not count the first review of a card
Held by: `site/src/review/retention.core.test.ts` › leaves retention unchanged for a review of a card that is not due

- Whether a card was due is judged on the calendar day the reviewing device
  stamped.

Held by: `site/src/review/retention.core.test.ts` › reads the day each device stamped, so a review made further east is due sooner

- Today shows the last 30 days per deck and Stats the last 12 weeks. A week
  with no due review shows empty, never 0%.

Held by: `site/src/review/retention.core.test.ts` › counts the due reviews of the last 30 days, today included, per deck
Held by: `site/src/review/retention.core.test.ts` › gives each deck 12 weeks, oldest first, ending on the week of today
Held by: `site/src/review/retention.core.test.ts` › renders a week with no due review as empty, and a week with none recalled as 0%

## Review

- A deck whose cards are all outside today's plan reviews its seen cards ahead
  of their day.

Held by: `site/src/review/daily-plan.core.test.ts` › reviews the seen cards of the deck ahead when the plan holds none of its cards

- A session ends with the share recalled on the first try.

Held by: `site/src/routes/OpeningTrainerPage.test.tsx` › recalls a card and shows its idea, misses a card through Show the move, and ends with the recalled share

## Streak

- The streak counts the calendar days stamped on the reviews, so it is the
  same on every device and across a change of time zone.

Held by: `site/src/review/streak.core.test.ts` › reads the stamped day across a time-zone change, not the instant

- A streak whose last review was yesterday still stands, because today is not
  over. One whose last review was two days ago is 0.

Held by: `site/src/review/streak.core.test.ts` › keeps a streak that ended yesterday, because today is not over
Held by: `site/src/review/streak.core.test.ts` › is 0 for a streak that ended two days ago
