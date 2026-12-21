---
date: 2026-12-18
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#216'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/pragma/site/src/lib/copy-text.hook.ts]
time-to-detect: days
tags: [pragma, blueprints, react]
zone: apps/pragma/site/src/lib/copy-text.hook.ts
recurs: none (the first entry on a marker whose blueprint's property the code lacks)
---

# The copy message the first tap took away

## User impact

A band member who taps *Copy order* or *Copy the channels* twice within two
seconds sees the second "copied" message vanish early.

| | Seen | Expected |
| --- | --- | --- |
| Copy, wait 1.5 s, copy again, wait 1 s | no message (hook test before the fix: `Expected: "copied"`, `Received: "none"`, measured by the `copy-order-test` agent) | "copied", for two seconds after the second tap |

The technical validator of PR #525 saw it and left it as a note: "Same
behaviour as the deleted setlist hook, and the spec says nothing about
repeated taps" (`technical-validation-2026-12-17-1826.md`, *Notes*).

## Causal chain

- The second message disappeared 0.5 s after it appeared.
  - The first copy's timer fired and set the feedback to `null`.
    - Each copy started a timer and none cleared the previous one.
      ← the faulty lines, `copy-text.hook.ts` before this commit

      ```ts
      setFeedback(isCopied ? 'copied' : 'failed');
      window.setTimeout(() => setFeedback(null), COPY_FEEDBACK_MS);
      ```

      - PR #525 generalised the setlist hook of PR #216, which had the same
        two lines under the same marker.

## Root cause of occurrence

*Thought `// @FollowsBlueprint hook-timer-owned-by-handlers` described the
hook, actually its blueprint's defining property is the clear this hook
lacked.* The blueprint, `useTimedOffer` in
`apps/pragma/site/src/components/molecules/timed-offer.hook.ts`, says:
"Clearing before each start is what keeps a second presentation from being
withdrawn by the first one's timer."

## Detection failure causes

- **Tests:** no test tapped twice. The setlist *Copy order* had no page test
  at all (`grep -rn "Copy order" --include=*.test.tsx` found none).
- **Mutation:** `apps/pragma/vitest.mutation.config.ts` covers `.core`,
  `.utils` and `.adapter` files, not hooks.
- **Review:** the validator saw it and filed it as preexisting.

## Countermeasure

`useCopyText` now presents its result through `useTimedOffer`, which clears
before each start. A fake-timer test copies twice and checks the second message
lasts its full two seconds. It failed before the fix and passes after.

## Eradication

**Type:** structural impossibility (level 1). `useCopyText` owns no timer
any more, so it cannot forget to clear one. Its marker moved to
`hook-stateless-callback`.

Similar instances: every follower of `hook-timer-owned-by-handlers` that calls
`setTimeout` also calls `clearTimeout`
(`grep -rl "@FollowsBlueprint hook-timer-owned-by-handlers" apps packages`,
then counting both calls per file, this session). `copy-text.hook.ts` was the
only one with no clear.
