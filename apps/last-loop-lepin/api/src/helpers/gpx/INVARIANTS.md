# Invariants of last-loop-lepin, in `api/src/helpers/gpx`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/last-loop-lepin/`.

## GPX track

- A GPX file with no track or no usable point is refused.

Held by: `api/src/helpers/gpx/gpx.core.test.ts` › throws the missing-root message when no <gpx> or <trk> root is present
Held by: `api/src/helpers/gpx/gpx.core.test.ts` › throws the no-trkpt message when <gpx> contains an empty <trkseg>
Held by: `api/src/edition/edition.controller.test.ts` › returns 400 when the GPX is unparseable

- Elevations and timings are kept for every point or for none, so a profile
  never mixes real and missing values.

Held by: `api/src/helpers/gpx/gpx.core.test.ts` › one-missing-ele: returns null pointElevations (all-or-nothing)
Held by: `api/src/helpers/gpx/gpx.core.test.ts` › one-missing-time: returns null pointTimeFractions (timing-partial = fallback)

- A track's timing runs from 0 to exactly 1 and never goes backwards.

Held by: `api/src/helpers/gpx/gpx.core.test.ts` › forces the last fraction to be exactly 1 (no floating-point drift)
Held by: `api/src/helpers/gpx/gpx.core.test.ts` › returns null when the span is negative (descending timestamps)
Held by: `api/src/edition/edition.schema.utils.test.ts` › rejects a non-monotonic series
