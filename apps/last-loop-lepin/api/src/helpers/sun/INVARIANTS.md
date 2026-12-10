# Invariants of last-loop-lepin, in `api/src/helpers/sun`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Sunrise and sunset

- Sunrise and sunset at Lépin match the known summer solstice times.

Held by: `sun.core.test.ts` › matches known summer solstice times at Lépin

- Sunrise and sunset at Lépin match the known winter solstice times.

Held by: `sun.core.test.ts` › matches known winter solstice times at Lépin

- A place and day with no sunset is refused rather than given made-up times.

Held by: `sun.core.test.ts` › throws SunCalculationError at polar latitudes near summer solstice (polar day)

- A place and day with no sunrise is refused rather than given made-up times.

Held by: `sun.core.test.ts` › throws SunCalculationError at polar latitudes near winter solstice (polar night)
