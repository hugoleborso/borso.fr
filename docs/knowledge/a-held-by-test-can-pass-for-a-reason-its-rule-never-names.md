---
summary: 'The invariants gate checks that a `Held by` title names a test that exists, never that the test asserts the rule; break the rule in the code, watch the cited test go red, then restore it.'
triggers:
  paths:
    - 'apps/**/INVARIANTS.md'
---

# A `Held by` test can pass for a reason its rule never names

`scripts/check-vocabulary-paths.sh` fails a `Held by` line whose file or title
is gone. It cannot read what the test asserts. On PR #478, four tests were
cited under a rule, or under a gate case, and stayed green with that rule
broken:

- **Codes stored only as hashes, talos and pragma.** The rule says codes and
  tokens are stored only as hashes. Both cited tests checked the tokens only.
  Pragma's looked for the consent code in the grants table, which never holds
  it, so the check passed whatever the code table held. PR #478 added a read
  of the code table right after consent to each test, and saw each go red with
  the code stored in clear.
- **A gate case, round 2 of PR #478's review.** `refuses a Held by line with
  no rule above it` deleted the only rule, so its section was empty too. With
  the orphan check removed from a copy of the gate, the test still exited 1, on
  "a section with no rule"
  (`docs/features/meta/plain-invariants/validation/technical-validation-2026-12-10-1054.md`, row D03).
- **Two claims, one test, round 3.** A talos routine rule claimed a 200-character
  cap and the run id. Its one kept test asserted the id only
  (`technical-validation-2026-12-10-1139.md`, row B08). 335 rules had just
  gone from several tests to one.
- **Skull King retries.** An agent restoring rules lowered `CONFLICT_RETRIES`
  in `apps/skull-king/api/src/games/games.service.ts` and the eight-phone retry
  test stayed green, because the database client retries each transaction on
  its own (the agent's log, in a worktree the PR never merged).

What to do before you cite a test:

1. Break the rule in the code, in the smallest way that breaks it.
2. Run the cited test alone and watch it fail for that reason, not for another.
3. Restore the code. When the test stays green, it does not hold the rule:
   split the rule, cite a test that asserts the rest, or write one.

The restore agents of PR #478 worked this way, and their reports name, for
each new test, the change that turned it red.

## Related

- [`a-race-test-must-prove-the-race-happened.md`](./a-race-test-must-prove-the-race-happened.md)
- [`the-shell-gates-are-only-ever-run-where-they-pass.md`](./the-shell-gates-are-only-ever-run-where-they-pass.md)
- [`../dantotsus/a-voided-punch-still-held-its-loop.md`](../dantotsus/a-voided-punch-still-held-its-loop.md)
