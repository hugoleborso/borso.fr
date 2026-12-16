# Technical validation — Lessons from PR #511

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-511
- Base: ddc41e74d5411b66109a056cb39217e07d917af3
- Run at: 2026-12-16T16:50:52Z
- Round: 2
- Reviewed: 83784057cb00509027aac53a230863ee524ad3f2
- Touched workspaces: @borso-app/last-loop-lepin (api `__test/` seed test), root tooling (`scripts/hooks/`), `docs/standards/`

Round 2 reads only `git diff 11295c1a9fc9c7338788b544fd1ffc4fde43fbc6..HEAD`, one commit (`83784057c test(last-loop-lepin): seeded altitudes add up to the seed's gain`). That commit changes the seed controller test, one refusal line of the worktree hook and its test, one `reviewer` bullet in `docs/standards/06-data-fetching.md`, and adds the friction log and the round-1 report. Its message dismisses no finding. It carries no new scope, so categories A and D are not re-walked beyond the round-1 rows. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

No row changes. Round 1 rows A01 to A12 stand. The fix commit touches no file those rows quote except the refusal line of A05, which still lists the unseen changes (`...unseen,` at scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:32).

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D01 (blocking): no test asserts a seeded edition carries `pointElevations` | `83784057c` apps/last-loop-lepin/api/src/__test/test-seed.controller.test.ts:54-55: `const elevations = edition?.gpx.trackJson.pointElevations ?? [];` / `expect(elevations).toHaveLength(edition?.gpx.trackJson.points.length ?? -1);`. Red probe: deleting `pointElevations` from `SAMPLE_GPX` at test-seed.service.ts:65 fails the test with `AssertionError: expected [] to have a length of 5 but got +0`. The test seeds `race-down-to-one-survivor` only. **structural:** every other fixture takes the same constant through `buildFixtureEdition` (`gpx: SAMPLE_GPX,` at test-seed.service.ts:84, called at :100 for the race fixtures and :155-156 for `registration-open`) | PASS |
| R02 | D02 (blocking): no test asserts the altitudes add up to `elevationGainMeters` | `83784057c` test-seed.controller.test.ts:56: `expect(smoothedElevationGainMeters(elevations)).toBe(edition?.gpx.elevationGainMeters);`. Red probe: `elevationGainMeters: 250` changed to `300` at test-seed.service.ts:55 fails the test with `AssertionError: expected 250 to be 300 // Object.is equality`. Both probes restored with `git checkout HEAD --`, `git status --porcelain` empty afterwards | PASS |
| R03 | B10 (non-blocking): refusal pointed a `technical-validator` at `/visual-validation step 0` | `83784057c` worktree-agent-starts-on-branch.core.ts:31: `` `The agent's worktree is reset onto ${commit} and cannot see these changes. Commit them first: a validator reviews only what is committed.` ``. It names no step of either skill, and matches `.claude/skills/technical-validation/SKILL.md:61` (`Commit first: it reviews only what is …`). Test updated at worktree-agent-starts-on-branch.core.test.ts:148 | PASS |
| R04 | B11 (non-blocking): disabled-submit rule had no `## Enforced by` bullet | `83784057c` docs/standards/06-data-fetching.md:327-328, under `## Enforced by` (:280): `` - `reviewer` checks that a submit button disabled until the form is complete has a line beside it saying what is missing, as `FormGapsNote` does. `` The checklist grep (`grep -n -A6 '^- \`reviewer\`' docs/standards/[0-9]*.md`) picks it up. `FormGapsNote` exists at apps/last-loop-lepin/site/src/components/organisms/FormGapsNote.tsx | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/last-loop-lepin/api/src/__test/test-seed.controller.test.ts scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited, `noUncheckedIndexedAccess`, names | read the fix diff in full | No `as`, no `any`, no index access; the new local `elevations` names its content; the `?? []` and `?? -1` fallbacks make a null edition fail the length assertion instead of throwing | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin (back-e2e) | `pnpm --filter @borso-app/last-loop-lepin run test:e2e src/__test/test-seed.controller.test.ts --reporter=verbose` | 0, 1 file, 7 tests, including `seeds the race-down-to-one-survivor fixture (edition + roster + alice punches)` | PASS |
| C02 | root tooling | `pnpm exec vitest run scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts --reporter=verbose` | 0, 10 tests, including `refuses while the checkout holds a change the reset worktree would not see` | PASS |
| C03 | root tooling, coverage | `pnpm exec vitest run --changed 11295c1a9fc9c7338788b544fd1ffc4fde43fbc6 --coverage --reporter=verbose` | 0; `worktree-agent-starts-on-branch.core.ts` 100/100/100/100 | PASS |
| C04 | mutation | `scripts/mutate-changed.sh 11295c1a9fc9c7338788b544fd1ffc4fde43fbc6 scripts/hooks` | 0; `worktree-agent-starts-on-branch.core.ts` 87 killed, 0 survived, score 100 | PASS |

No app core file, lockfile or catalog changed since the reviewed SHA, so no core vitest run applies.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Every seed fixture's edition carries altitudes | See R01. `it('seeds the race-down-to-one-survivor fixture (edition + roster + alice punches)', …)` at test-seed.controller.test.ts:50; assertion :55 `expect(elevations).toHaveLength(edition?.gpx.trackJson.points.length ?? -1);` | PASS |
| D02 | The gain of the five altitudes equals the seed's `elevationGainMeters` | See R02. Same test; assertion :56 `expect(smoothedElevationGainMeters(elevations)).toBe(edition?.gpx.elevationGainMeters);` | PASS |

Rows D03 to D08 of round 1 are untouched by the fix and stand.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Fix diff | Does it add a write path or per-process state? | `git diff 11295c1a9..HEAD` changes two test files, one string literal in a pure hook check and two docs. No `insert(`, `update(`, `delete(`, `onConflict`, `transaction(`, no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- Question: the seed test asserts altitudes for `race-down-to-one-survivor` only. The other fixtures share `SAMPLE_GPX` through `buildFixtureEdition` today, so D01 holds by construction. Should a future fixture build its own GPX, would it be worth looping the same two assertions over each fixture name?
- Question: the new refusal line joins two halves with a colon (`Commit them first: a validator reviews only what is committed.`), which the CLAUDE.md *Writing* section forbids for "replies, documents, commits and PR bodies". Does that rule cover hook output? The skill it echoes uses the same shape, so this stays a question.

## Verdict: PASS
