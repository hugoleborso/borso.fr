# Technical validation — Replay a finished edition's race from Archives

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/jolly-cerf-t6qcuk
- Base: ca13faba8532d89b982aa5c339f079503437b480
- Run at: 2026-12-16T02:04Z to 02:20Z
- Round: 1
- Reviewed: 63baf69c0e38c33137ddf6763f4601bf062e3e13, findings fixed in d4c3ec7e9bf59a4c94d472b15375789afe2f14ed
- Touched workspaces: @borso-app/last-loop-lepin

**Not independent.** The `technical-validator` agent could not be dispatched. The repository's `worktree-agent-starts-on-branch` PreToolUse hook rewrites the `Agent` call's input, and this cloud harness refuses a rewritten call. The implementing session walked the agent's procedure from `.claude/agents/technical-validator.md` itself. The findings below were fixed before this report was written, so the rows describe the reviewed SHA and name the fix commit.

7 use cases routed to /visual-validation (B1 browser half, B3 browser half, B7 browser half, B9, B10, B11, B14); out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | Archives card links to `/archives/<slug>` | site/src/components/organisms/ArchivedEditionCard.tsx | `<ButtonLink href={composeArchivedRacePath(edition.slug)} variant="primary">` | PASS |
| A02 | B2 | `/archives/<slug>` parses to `archived-race`, `/archives` stays `archives` | site/src/routes/route.core.ts | `ARCHIVED_RACE_PATH_PREFIX = '/archives/'`, slug checked with `RUNNER_SLUG_PATTERN` | PASS |
| A03 | B3, Q.O.D. 2 | Opens paused at the end, showing the server's final standings | site/src/routes/replay-playback.core.ts `openPlayback`; archived-race.core.ts `selectStandingsAt` | `isPlaying: false, anchorReplayMs: bounds.endMs`; at the end bound it returns `input.finalStandings` | PASS |
| A04 | B4 | End is the live screen's freeze instant, start is `startsAt` | site/src/routes/archived-race.core.ts `selectReplayBounds` | `selectRaceClockMs(edition, entries, Number.POSITIVE_INFINITY, true)` | PASS |
| A05 | B5, Q.O.D. 1 | Standings at T from `computeStandings` on punches ≤ T, withdrawals ≤ T, edition as live | site/src/routes/archived-race.core.ts `selectStandingsAt`, `toStandingsEdition` | `status: 'live'`, punches and withdrawals filtered by `isAtOrBefore(…, instantMs)` | PASS |
| A06 | B6 | One tick per loop start, one diamond per elimination at its decision or the closing top | site/src/routes/archived-race.core.ts `listLoopStartMarks`, `eliminationInstantMs` | `if (decided !== undefined) return new Date(decided.decidedAt).getTime();` then `startsAt + (outAtLoop + 1) * interval` | PASS |
| A07 | B7 | "Loop N · HH:MM" before the end, "End · HH:MM" at it, caption start / out / did-not-start / finish | site/src/routes/archived-race.core.ts `describeReplayInstant` | keys `archived-race.loop-at`, `archived-race.end-at`, `archived-race.caption.*` | PASS |
| A08 | B8 | Speed × elapsed, speeds 60/300/900, stops at the end, play at the end restarts | site/src/routes/replay-playback.core.ts | `Math.max(0, wallMs - playback.anchorWallMs) * playback.speed`; `isAtReplayEnd(instantMs, bounds) ? bounds.startMs : instantMs` | PASS |
| A09 | B8, Q.O.D. 3 | Playback ticks through an external store subscribed only while playing | site/src/routes/ArchivedRacePage.tsx:78 at 63baf69 | `playback.isPlaying ? subscribeReplayFrame : subscribeNoReplayFrame`. Failing case: play at ×300 and let the cursor reach the end. `playback.isPlaying` stays true, so the 250 ms interval keeps firing and the page recomputes the standings four times a second while it shows the play button. Fixed in d4c3ec7e9: the subscription now follows `isPlaybackRunning(playback, bounds, readReplayFrameTime())`; a browser probe saw `clearInterval` called once at the end | FAIL (blocking), fixed |
| A10 | B8 | A control changes playback from the state the user sees | site/src/routes/ArchivedRacePage.tsx:176-182 at 63baf69 | `setPlayback(togglePlayback(playback, …))`. Failing case: a speed tap and a play tap in the same tick; the play handler reads the stale `playback` and drops the new speed (seen in a scripted probe: ×900 then play ran at ×300). Fixed in d4c3ec7e9 with updater functions | FAIL (non-blocking), fixed |
| A11 | B10 | No follow, alert, self-punch, correction or race-over CSV UI | site/src/routes/ArchivedRacePage.tsx | `follow={null}`, `onPunch={null}`, `followedSlugs={null}`; no `PushAlertToggle`, `CorrectionBanner` or race-over banner rendered | PASS |
| A12 | B11 | Queries load once | site/src/lib/queries/standings.ts, passages.queries.ts | `useArchivedStandings`, `useArchivedLiveEvents`, `useArchivedEditionPassages` carry no `refetchInterval` | PASS |
| A13 | B12 | The API answers as before | api/src/ranking/ranking.service.ts | imports `computeStandings` from `@domain/standings.core`; every moved test passes (C01, C02) | PASS |
| A14 | B13 | Every string in fr and en | site/src/i18n/fr.json, en.json | `archived-race.*` and `archives.replay` in both; `i18n-parity.core.test.ts` passes | PASS |
| A15 | Edge, unknown slug | Not-archived message with a link to Archives | site/src/routes/ArchivedRacePage.tsx | `t('archived-race.not-archived')` when the edition is unknown or its status is not `finished` | PASS |
| A16 | Error case | Unreachable card on endpoint failure | site/src/routes/ArchivedRacePage.tsx | same `Card` and `CardBody` danger markup as SpectatorPage | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm lint` (oxlint type-aware, workspace) and `pnpm exec oxlint --type-aware` on the fix files | `[lint] clean: apps/last-loop-lepin`; exit 0 | PASS |
| B02 | knip | pre-push | refused `OutReason` re-exported unused at api/src/ranking/ranking.types.ts:8; fixed in 63baf69 before review | PASS |
| B03 | Typecheck | `pnpm typecheck` | no error printed | PASS |
| B04 | No `useEffect` | `grep -nE '\buseEffect\('` on changed site files | none found; playback uses `useSyncExternalStore` over `replay-frame.store.ts` | PASS |
| B05 | No `any`, assertions only `as const` | `grep -nP '\bany\b\| as [A-Z]'` on changed files | none found | PASS |
| B06 | Naming and file suffix | convention-drift pre-commit | refused `replay-frame-store.ts`; renamed `replay-frame.store.ts` before commit | PASS |
| B07 | Standards checklist: "a route composes organisms and owns no layout primitive" | read ArchivedRacePage.tsx in full | `<div className="flex flex-col gap-4 p-4 pb-36 sm:p-6 sm:pb-36">` at ArchivedRacePage.tsx:105; Introduced: this branch, copying SpectatorPage.tsx:151 which does the same; Fix size: one file | FAIL (non-blocking) |
| B08 | Standards checklist: "a comment documents something the code cannot say" | read the Stryker comment | archived-race.core.ts `// Stryker disable next-line StringLiteral: equivalent mutant, computeStandings only compares the status with 'finished'…` names why the mutant is equivalent | PASS |
| B09 | Standards checklist: VOCABULARY and INVARIANTS still true | read `Replay`, `Standings`, `Rank`, `Fastest lap`, `Runner status` and domain/INVARIANTS.md | each `Lives in:` path exists; each Held-by test exists in domain/standings.core.test.ts | PASS |
| B10 | Standards checklist: a site rule restating an API rule moves to domain | read archived-race.core.ts | standings rules are imported from `@domain/standings.core`, not copied | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `vitest run --project core --changed ca13faba… --coverage` | 0, 23 files, 303 tests | PASS |
| C02 | @borso-app/last-loop-lepin | `run test:e2e --changed ca13faba…` | 0, 25 files, 288 tests | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh ca13faba… apps/last-loop-lepin` at 63baf69 | 1: 16 survivors in archived-race.core.ts. The marks were built at module level in the test, so Stryker credited them to no test; `join(', ')` had no two-finisher case; `status: 'live'` is an equivalent mutant | FAIL (blocking), fixed |
| C04 | @borso-app/last-loop-lepin | same, after d4c3ec7e9 | 0, score 100.00 over 896 mutants | PASS |
| C05 | @borso-app/last-loop-lepin | `pnpm test:core` (whole core suite, run once before commit) | 0, 135 files, 1654 tests | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1 card links to the replay | `it('links a finished edition to its race replay')` at site/src/components/organisms/ArchivedEditionCard.test.tsx; `expect(replayLink.getAttribute('href')).toBe('/archives/lepin-2026')`. Missing at 63baf69 although the spec names it; added in d4c3ec7e9 | PASS |
| D02 | B2 route parse | `it('reads an archived race path and carries the edition slug')` route.core.test.ts:28; `it('reads the archives path')` :42 | PASS |
| D03 | B3 opens paused at the end | `it('opens paused at the end of the race, at the default speed')` replay-playback.core.test.ts:27 | PASS |
| D04 | B3 end equals final standings | `it('shows the server final standings at the end')` archived-race.core.test.ts:199 | PASS |
| D05 | B4 bounds | `it('runs from the start to the instant the live screen freezes the finished race on')` archived-race.core.test.ts:149 | PASS |
| D06 | B5 runner out at loop 2 still in race during loop 2 | `it('keeps a runner out at loop 2 in the race during loop 2')` :203 | PASS |
| D07 | B5 withdrawal after T ignored | `it('ignores the withdrawal decided after the cursor')` :223 | PASS |
| D08 | B6 ticks and diamonds | `it('puts one tick at the start of each loop')` :167; `it('puts each elimination at its decision, or at the top that closed the missed loop')` :181 | PASS |
| D09 | B7 label and captions | `it('names the race start…')` :268, `…did not start` :277, `…latest runner out…` :286, `…finishers at the end` :292, `joins the names of several finishers` :301 | PASS |
| D10 | B8 arithmetic, speeds, stop at end, restart | replay-playback.core.test.ts:45, :57, :72, :83, :150 | PASS |
| D11 | B12 API unchanged | moved tests in domain/standings.core.test.ts, domain/race-clock.core.test.ts, domain/fastest-lap.core.test.ts; C02 | PASS |
| D12 | B13 i18n | i18n-parity.core.test.ts passes with the new keys | PASS |
| D13 | Edge, no punch | `it('lasts at least the first loop when nobody ran')` :153 | PASS |
| D14 | Edge, corrections replayed as final | **structural:** the inputs are `/api/standings/:slug` and `/events`, which already apply corrections; nothing reads a correction history | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths | Does the diff write? | `git diff ca13faba…HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` shows no added or removed `insert(`, `update(`, `delete(`, `onConflict` or `transaction(` | PASS |
| E02 | `replay-frame.store.ts` module state | Per-process state | browser-only store; one tab's interval, cleared when the last listener leaves (`if (intervalId === null \|\| listeners.size > 0) return; clearInterval(intervalId)`) | PASS |

## Blocking findings

- A09 — the frame interval kept running after the replay reached its end. Fixed in d4c3ec7e9.
- C03 — 16 mutants survived in archived-race.core.ts. Fixed in d4c3ec7e9, score 100.

## Non-blocking findings

- A10 — controls read stale playback within one tick. Fixed in d4c3ec7e9.
- B07 — the route owns a layout `div`, as SpectatorPage already does. Left as is so both race screens keep one shape.

## Notes

- This review is not independent, for the reason in the preamble.

## Verdict: PASS
