# Invariants of last-loop-lepin, in `api/src/helpers/gpx`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## GPX track

- A GPX file with no track is refused.

Held by: `gpx.core.test.ts` › throws the missing-root message when no <gpx> or <trk> root is present

- A GPX file with no usable point is refused.

Held by: `gpx.core.test.ts` › throws the no-trkpt message when <gpx> contains an empty <trkseg>

- Elevations are kept for every point or for none, so a profile never mixes real
  and missing values.

Held by: `gpx.core.test.ts` › one-missing-ele: returns null pointElevations (all-or-nothing)

- Timings are kept for every point or for none.

Held by: `gpx.core.test.ts` › one-missing-time: returns null pointTimeFractions (timing-partial = fallback)

- A track's timing runs from 0 to exactly 1.

Held by: `gpx.core.test.ts` › forces the last fraction to be exactly 1 (no floating-point drift)

- A track's timing never goes backwards.

Held by: `api/src/edition/edition.schema.utils.test.ts` › rejects a non-monotonic series
