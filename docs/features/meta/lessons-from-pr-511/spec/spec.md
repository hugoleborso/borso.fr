# Lessons from PR #511

## Goal

Remove the causes [the inventory](../inventory.md) found, with the code each one needs.

## Data shape

`SAMPLE_GPX.trackJson` in `apps/last-loop-lepin/api/src/__test/test-seed.service.ts` gains `pointElevations: number[]`, one altitude per point, as `edition.schema.ts` requires.

## Behaviour

- Every seed fixture's edition carries altitudes, so the elevation tab of a local run shows a profile with gridlines instead of its unavailable message. The gain of the five altitudes, 250 m, equals the seed's `elevationGainMeters`.
- `worktree-agent-starts-on-branch` refuses a worktree dispatch of an agent whose type ends in `-validator` while `git status --porcelain` lists a change outside `docs/kaizen/`, and lists those changes. Other agents and a friction log alone pass.
- `screens-shown` behaves as before. Its pull-request head lookup is shorter.

## Out of scope

The visible screens of every app. No site file changes.
