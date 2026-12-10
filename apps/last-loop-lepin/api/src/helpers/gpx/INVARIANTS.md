# Invariants of last-loop-lepin, in `api/src/helpers/gpx`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## GPX track

- A GPX file with no track or no usable point is refused.

Held by: `gpx.core.test.ts` › throws the missing-root message when no <gpx> or <trk> root is present

- Elevations and timings are kept for every point or for none, so a profile
  never mixes real and missing values.

Held by: `gpx.core.test.ts` › one-missing-ele: returns null pointElevations (all-or-nothing)

- A track's timing runs from 0 to exactly 1 and never goes backwards.

Held by: `gpx.core.test.ts` › forces the last fraction to be exactly 1 (no floating-point drift)
