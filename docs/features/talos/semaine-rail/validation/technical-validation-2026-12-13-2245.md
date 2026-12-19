# Technical validation — Hugo reads each day of his week on the rail, without tapping

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, no plan by design)
- Branch: claude/talos-semaine-rail
- Base: a73d0b11646dd1d6eb03a4888bbb5a8d11cbf08d
- Run at: 2026-12-13T22:39:16Z
- Round: 2
- Reviewed: 2991482c99ab0179155380f69ab0c28b79923340
- Touched workspaces: @borso-app/talos (site, docs)

Round 2 reads `git diff e389c918742168a012d72672c7e0d4207f2027d8..HEAD`, one commit (`2991482c`, "fix(talos): cover the rail's hidden header, free days and empty sheet"). It changes `App.test.tsx`, `WeekDayRow.tsx`, the site `week-load.core.ts` and its test, one sentence of the spec's S2.4, and the kaizen log. No fix commit carries new scope. The commit message dismisses no round-1 finding. It fixes the non-blocking B08 by renaming `selectTrackShares` to `deriveTrackShares`, which the verb table at `docs/standards/01-naming.md:65` gives to "A view computed from source data".

The spec's S2.4 gained a sentence after round 1: "A duration rounds to the minute, and one that rounds to 0 minutes counts as 0, for the meeting hours and the hours to confirm alike." It gets rows A01 and D01 to D03 below. No use case newly routed to /visual-validation; the 8 routed in round 1 stay out of scope.

No merge commit above the reviewed SHA.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S2.4 (amended) | A duration rounds to the minute; one that rounds to 0 minutes counts as 0, for the labels of meeting hours and hours to confirm | apps/talos/site/src/components/organisms/week-load.core.ts:86-88; WeekDayRow.tsx:29-32,46; WeekDaySheet.tsx:22-23,30-31 | `const totalMinutes = Math.round(hours * MINUTES_PER_HOUR);` `if (totalMinutes <= NO_MINUTES) return null;` and every label reads `describeDuration(day.meetingHours)` / `describeDuration(day.hoursToConfirm)`, so a null gives « libre », « Aucune réunion » and no to-confirm line | PASS |
| A02 | S2.4 (amended) with S2.5 | A duration that counts as 0 draws no solid or hatched part on the track | WeekDayRow.tsx:35; week-load.core.ts:57-60 | `const shares = deriveTrackShares(day.meetingHours, day.hoursToConfirm);` reads the raw hours, not the rounded minutes. Failing case: a day with `meetingHours: 0.005` reads « libre » and « Aucune réunion », yet `deriveTrackShares(0.005, 0)` returns `{ filled: 0.000625, pending: 0 }`, a solid part of width `0.0625%`. Same for `hoursToConfirm: 0.005` → `pending: 0.000625`. On a 375 px screen that is a fraction of a pixel, so nothing visible breaks | FAIL (non-blocking) |
| A03 | B08 rename | The track helper keeps its behaviour under its new name | week-load.core.ts:57-60 | `export function deriveTrackShares(meetingHours: number, hoursToConfirm: number): TrackShares {` body unchanged; `grep -rn selectTrackShares apps` prints nothing | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D08 (score and verdict hidden when missing) | `2991482c` apps/talos/site/src/App.test.tsx:457-466, `it('hides the score and the verdict of a week that has none')`, `expect(week?.firstElementChild?.textContent).toBe('Garde tes soirées. · 3 échéances');`. Probe: replacing the `week.score === null ? null :` guard at WeekLoadPanel.tsx:37 with `false ? null :` fails this test (1 failed). The verdict guard is held by the type system instead: the same probe on WeekLoadPanel.tsx:44 leaves the test green, because `t()` of an undefined key renders an empty `<p>`, but `tsc` refuses it with `WeekLoadPanel.tsx(46,40): error TS2345: Argument of type 'WeekVerdict \| null' is not assignable to parameter of type '"busy" \| "light" \| "normal"'` | PASS |
| R02 | D15 (« libre » at 0 meeting hours) | `2991482c` App.test.tsx:424, `expect(rows[1]?.querySelector('.font-mono')?.textContent).toBe('libre');`. Probe: setting `"today.week.row.free": "-"` in fr.json now fails `-t "seven rows on the rail"` (1 failed), where round 1 saw it pass | PASS |
| R03 | D24 (« Aucune réunion » as the sheet title of a free day) | `2991482c` App.test.tsx:450-453, `fireEvent.click(secondRow);` `expect(container.querySelector('dialog[open] h2')?.textContent).toBe('Aucune réunion');`. Probe: changing WeekDaySheet.tsx:31 to `t('today.week.row.free')` fails with `expected 'libre' to be 'Aucune réunion'` | PASS |

Every probe file was restored with `git checkout HEAD -- <path>`; `git status --short` printed nothing afterwards.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on App.test.tsx, WeekDayRow.tsx, week-load.core.ts, week-load.core.test.ts | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read the diff | `secondRow`, `totalMinutes`, `NO_MINUTES`; none found | PASS |
| B03 | Magic numbers and strings are named constants | read the diff | `NO_HOURS` became `NO_MINUTES = 0` at week-load.core.ts:8, used at :88; test literals only | PASS |
| B04 | No type assertion beyond `as const`/`as unknown`, no `any` | `grep -nP '\bany\b\| as [A-Z{(]'` on WeekDayRow.tsx and week-load.core.ts | none found | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read the diff | `const secondRow = rows[1]; if (secondRow === undefined) throw new Error('no second row');` at App.test.tsx:450-451 | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed source files | none found | PASS |
| B07 | Standards checklist (01-naming): "a `build…`, `project…` or `select…` returns what its verb says" | read week-load.core.ts in full | `deriveTrackShares` returns a view computed from the hours, matching `01-naming.md:65` (`project…` and `derive…`, "A view computed from source data"). Round-1 B08 is fixed | PASS |
| B08 | Standards checklist (10-testing): test names state behaviour and condition | read the diff | `'answers no duration when the hours round to zero minutes'`, `'hides the score and the verdict of a week that has none'` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed e389c918742168a012d72672c7e0d4207f2027d8 --coverage --reporter=verbose` | 0. 7 files, 75 tests, including the feature's `site/src/App.test.tsx` and `site/src/components/organisms/week-load.core.test.ts`; the new tests `hides the score and the verdict of a week that has none` and `answers no duration when the hours round to zero minutes` ran; coverage 100% statements, branches, functions, lines | PASS |
| C02 | @borso-app/talos | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh e389c918742168a012d72672c7e0d4207f2027d8 apps/talos` | 0. site `week-load.core.ts`, 52 mutants, 52 killed, 0 survived | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | no `*.utils.ts` added or removed since round 1, which found none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S2.4 (amended): a duration rounding to 0 minutes counts as 0 | `it('answers no duration when the hours round to zero minutes')` at apps/talos/site/src/components/organisms/week-load.core.test.ts:110; `expect(describeDuration(0.005)).toBeNull();` at :111 | PASS |
| D02 | S2.4 (amended): a duration rounds to the minute | same test, `expect(describeDuration(0.01)).toStrictEqual({ key: 'today.week.duration.hours-and-minutes', values: { hours: '0', minutes: '01' } });` at :112-115 | PASS |
| D03 | S2.4 (amended): the rule holds for meeting hours and hours to confirm alike | **structural:** both labels come from the one function, `describeDuration(day.meetingHours)` and `describeDuration(day.hoursToConfirm)` at WeekDayRow.tsx:29,31 and WeekDaySheet.tsx:22-23 | PASS |
| D04 | S1.1: score hidden when missing (round-1 D08) | see R01; App.test.tsx:466 | PASS |
| D05 | S1.1: verdict hidden when missing (round-1 D08) | **structural:** `selectVerdictLabelKey(verdict: WeekVerdictName)` at week-load.core.ts:62 takes no null, so the guard at WeekLoadPanel.tsx:44 cannot be dropped without a TS2345 (probed, see R01) | PASS |
| D06 | S2.4: « libre » at 0 meeting hours (round-1 D15) | see R02; App.test.tsx:424 | PASS |
| D07 | S3.1: « Aucune réunion » as the sheet title (round-1 D24) | see R03; App.test.tsx:453 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Write paths and per-process state | `git diff e389c918…HEAD --stat` touches only site files, docs and tests; no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and the only module-level value added is `const NO_MINUTES = 0;` at site week-load.core.ts:8 | PASS |

## Blocking findings

- none

## Non-blocking findings

- A02 — the track still draws a sub-pixel solid or hatched part for a duration the amended S2.4 counts as 0 (`deriveTrackShares(0.005, 0)` → `filled: 0.000625`). Feeding the track the rounded minutes would align it with the labels.

## Notes

- The amended S2.4 sentence sits in the left-column bullet while naming the hours to confirm too. Does "counts as 0" also govern the track widths of S2.5 and the accessible name, or only the written labels? A02 reads it as governing the track.
- The round-1 note about `CONTRAT.md` saying "nothing scrolls at 375 by 812" while the rail makes « Jour » scroll is still an open operator question in the spec.
- The validator's worktree started at the base `a73d0b11` again, not the tip. The review checked out `2991482c` first. `scripts/kaizen.sh log` refused to log this from a detached checkout ("this checkout is on no branch").

## Verdict: PASS
