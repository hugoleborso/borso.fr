# Invariants of borso-fr, in `site/src/components/organisms`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Galaxy

- While animation is paused the stars hold still, so they do not jump when it
  resumes.

Held by: `galaxy-clock.core.test.ts` › holds the previous reading while the animation is paused

- The stars add up the distance of each frame, so a change of speed mid-flight
  does not tear the field.

Held by: `galaxy-clock.core.test.ts` › accumulates rather than deriving distance from the clock, so a speed change does not tear
