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

None yet. The operator decides whether a hook a pull request changes joins
the mutation gate, because it changes when CI fails a pull request.

## Eradication

**Type:** DevX check (level 2), pending the operator's answer.

**Proposed:** add `hook` to the suffix lists of `scripts/mutate-changed.sh`
and the mutation configs, scoped to the hooks a pull request changes, and add
a `.hook.ts` row to the standard's table. The whole-suite coverage gate stays
off hooks, so the 39 hooks with no test do not all need one at once.

**Library:** none. Stryker is already the role.
