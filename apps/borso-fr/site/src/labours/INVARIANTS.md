# Invariants of borso-fr, in `site/src/labours`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Challenge

- Only a done or a partial challenge weighs in a score. Every other status
  counts nothing.

Held by: `labours.core.test.ts` › counts nothing for statuses that carry no weight

## Edition

- The years on offer are listed oldest first.

Held by: `labours.core.test.ts` › returns the years as numbers, oldest first

## Month

- A month with no cover of its own borrows its first photo when it has
  several.

Held by: `labours.core.test.ts` › lends the first photo when the month has several

- A month with a single photo borrows none, so a lone photo stays with its
  challenge.

Held by: `labours.core.test.ts` › keeps a lone photo for the challenge itself

- The running month is live in the edition of the running year.

Held by: `labours.core.test.ts` › names the running month for the running year

- No month is live in the edition of a past year.

Held by: `labours.core.test.ts` › names nothing for a past edition

## Proof

- A challenge shows its photos and videos apart from its other proofs, and
  keeps the order of each.

Held by: `labours.core.test.ts` › splits media from chips, keeping the order of each

- A challenge with only photos and videos shows no empty group for other
  proofs.

Held by: `labours.core.test.ts` › drops the chip section when there is nothing to put in it

## Score

- A done challenge is worth one and a partial one a half, out of the number of
  challenges.

Held by: `labours.core.test.ts` › counts a completed challenge as one and a partial one as a half

- A score is written the French way, so a half point reads with a comma like
  the distances on the same page.

Held by: `labours.core.test.ts` › writes a half with a comma, which is the separator French uses
