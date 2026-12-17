# Plan — Replay a finished edition's race from Archives

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md).

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Q1, B5, B12 | Standings at T computed by the client with the server's rules | Slice 1 moves `computeStandings` to `domain/standings.core.ts`, `fastestLap` to `domain/fastest-lap.core.ts`, and the timing helpers it reads (`loopIndexAt`, `totalHourlyTops`, `isRaceEndReached`, `hourlyTopOfLoopMs`, `loopDurationMs`, `lastLoopDurationMs`) to `domain/race-clock.core.ts`. Types in `domain/standings.types.ts`, generic over the runner. Their tests move with them. API callers import from `@domain/*`. `mostRecentCorrectionAt` and `formatStandingsAsCsv` stay in `api/src/ranking/ranking.core.ts` | Every moved test passes unchanged in substance |
| Q2, B3 | Last frame shows the server's final standings | `site/src/routes/archived-race.core.ts`, `selectStandingsAt` returns the server standings when T reaches the end | Core test |
| B4, B6 | Bounds and slider marks | `archived-race.core.ts`: `selectReplayBounds`, `listReplayMarks` | Core test |
| B7 | Time label and caption | `archived-race.core.ts`: `describeReplayInstant` returns i18n keys and values | Core test |
| Q3, B8 | Playback without `useEffect` | `site/src/replay-frame-store.ts` (external store, 250 ms interval, started on first listener); `archived-race.core.ts`: `readPlaybackInstant`, `startPlayback`, `pausePlayback`, `seekPlayback`, `changePlaybackSpeed` | Core test on the arithmetic |
| Q4, B2 | Own route | `route.core.ts` parses `/archives/<slug>` to `archived-race`; `App.tsx` maps it to `ArchivedRacePage` | `route.core.test.ts` |
| B1 | Archives button | `ArchivedEditionCard.tsx` gains a primary `ButtonLink` | Browser pass |
| B9, B10, B14 | Archive screen | `site/src/routes/ArchivedRacePage.tsx` reuses `LiveTicker`, `LiveTabs`, `CourseCard`, `RunnerFocusCard`, `RunnerList`, `LiveFeed` and adds `ArchiveBanner` and `ReplayBar` organisms. Follow and punch props are passed inert | Browser pass |
| B11 | No polling | `useStandings`, `useLiveEvents`, `useEditionPassages` gain no flag. The page uses new `useArchivedStandings` and `useArchivedEvents` hooks in `standings.ts` with a long `staleTime` and no `refetchInterval` | Network log in the browser pass |
| B13 | i18n | `site/src/i18n/locales/{fr,en}` gain an `archived-race` block | i18n check in CI |
| Out of scope | Cursor in URL, live replay, new endpoint, relay member at T, correction history | (out of scope) | — |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| The move changes API standings | high | Pure move, same tests, API callers only change their import | Ranking core and service tests |
| Recomputing standings on every 250 ms frame is slow on a large field | medium | Memoise on the count of events at or before T, which only changes when an event passes | Browser pass on the seed; profiling a large field is a known gap |
| The client clock bounds differ from the live freeze instant | low | Reuse `selectRaceClockMs` | Core test |
| The replay bar hides the bottom of the page | medium | Page padding equals the bar height | Browser pass at 375 px |

## Code-quality self-check

- [x] Type assertions are only `as const` and `as unknown`.
- [x] No `any`.
- [x] No abbreviations.
- [x] Magic numbers named.
- [x] No prose comments.
- [x] Function names describe the result.
- [x] Scope `last-loop-lepin`.
- [x] Pure helpers in `.core.ts` with sibling tests at 100%.

## Pre-flight gates

1. `pnpm --filter last-loop-lepin build`.
2. `pnpm --filter last-loop-lepin exec vitest run --project core`.
3. `/technical-validation docs/features/last-loop-lepin/archived-race-replay/spec/spec.md`.
4. `/visual-validation docs/features/last-loop-lepin/archived-race-replay/spec/spec.md`.

## Open questions / unknowns

- None.

## Missing technical skills

- None.
