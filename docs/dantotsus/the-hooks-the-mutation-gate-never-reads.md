---
date: 2026-12-19
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#526'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/mutate-changed.sh, docs/standards/10-testing.md]
time-to-detect: months
tags: [testing, react, kaizen]
zone: docs/standards/10-testing.md
recurs: [the-copy-message-the-first-tap-took-away]
---

# The hooks the mutation gate never reads

## User impact

A band member who copied twice in two seconds lost the second message
(`the-copy-message-the-first-tap-took-away`). That hook had three passing
tests, and Stryker run on it by hand scored 0.00, with 6 survivors including
the mutant that empties `useCopyText` (friction log of PR #526, 09:40,
`copy-order-test` agent). No gate had run Stryker on it.

## Causal chain

- The copy timer defect shipped in PR #525 with green CI.
  - `scripts/mutate-changed.sh` printed "no gated file ... changed" for
    `copy-text.hook.ts` (friction log, 09:40).
    - The gate selects `.core`, `.utils` and `.adapter` files only
      (`scripts/mutate-changed.sh` lines 106 and 150, and
      `apps/pragma/vitest.mutation.config.ts`).
      - `docs/standards/10-testing.md`, *Which suffix earns a gate*, lists
        no `.hook.ts` row at all. ← the standard
        - Its own criterion fits hooks: behaviour that can be wrong (a timer,
          a retry) and drivable without a dependency (`renderHook` and fake
          timers, as the fix's test does).

## Root cause of occurrence

*Thought React hooks hold wiring, actually they hold timers and state rules
that can be wrong without the type checker noticing.* The suffix table was
never asked about `.hook.ts`. 50 hook files exist under `apps/` and
`packages/`, and 11 have a sibling test (measured this session).

## Detection failure causes

- **Kaizen:** the PR #525 sweep named "Mutation: ... not hooks" as a
  detection failure in the copy-timer entry, then eradicated only that hook.

## Countermeasure

The operator chose on 2026-12-19 that a hook a pull request changes joins the
mutation gate. `scripts/mutate-changed.sh` now selects a changed `.hook.ts`,
or the hook whose `.hook.test.ts(x)` changed, and every app's Stryker and
mutation Vitest configs include hooks and their tests. The whole-suite
coverage gate stays off hooks, so the 39 hooks with no test need one only
when a pull request changes them. The testing standard has a `.hook.ts` row.

## Eradication

**Type:** DevX check (level 2). A changed hook whose tests miss a mutant now
fails CI.

**Proof it can fail:** before, `mutate-changed.sh` ran nothing on
`copy-text.hook.ts` and Stryker by hand scored it 0.00 (friction log of
PR #526). Now Stryker in `apps/pragma` mutates it with the new configs and
scores 100 (6 killed) on the fixed hook. The two new cases of
`scripts/mutate-changed.test.ts`, a changed hook and a changed hook test,
fail on the old script and pass on the new one (this session). The mutation
configs now pick up exactly the 11 sibling hook tests and no other file
(`vitest list --filesOnly` before and after, per app), and borso-fr's config
gained its `test-setup.ts`, whose cleanup its hook test needed. Dry runs of
borso-fr, talos and last-loop-lepin succeeded.

**Library:** none. Stryker is already the role.

| Way | Run | Result |
| --- | --- | --- |
| mutate-changed.sh on an app hook | `scripts/mutate-changed.test.ts` | refused |
| A changed file with another suffix and no row, such as a component or a service, in [Applications: decisions taken inside screens and services, about 530 of them, instead of 0](./a-name-moved-no-decision.md) | `scripts/mutate-changed.sh f82bd34fe apps/talos`, in the validator's session, `apps/talos/site/src/components/organisms/TodoTopics.tsx` not among the 5 files | passes |
