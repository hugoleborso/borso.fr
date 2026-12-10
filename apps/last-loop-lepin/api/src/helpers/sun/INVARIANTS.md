# Invariants of last-loop-lepin, in `api/src/helpers/sun`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/last-loop-lepin/`.

## Sunrise and sunset

- Sunrise and sunset at Lépin match the known solstice times.

Held by: `api/src/helpers/sun/sun.core.test.ts` › matches known summer solstice times at Lépin
Held by: `api/src/helpers/sun/sun.core.test.ts` › matches known winter solstice times at Lépin

- A place and day with no sunrise or no sunset is refused rather than given
  made-up times.

Held by: `api/src/helpers/sun/sun.core.test.ts` › throws SunCalculationError at polar latitudes near summer solstice (polar day)
Held by: `api/src/helpers/sun/sun.core.test.ts` › throws SunCalculationError at polar latitudes near winter solstice (polar night)
