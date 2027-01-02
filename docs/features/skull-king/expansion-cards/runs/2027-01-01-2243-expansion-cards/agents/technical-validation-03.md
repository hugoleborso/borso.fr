---
status: done
summary: "Technical validation round 2 passes on 8df6a45fc with no blocking finding, one non-blocking finding and three notes to triage."
artifacts:
  - docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0030.md
---

Verdict: PASS. No UNVERIFIABLE row and no blocking finding.

## Findings

- B01 (non-blocking): the title of the `isRefusalKept` test says a player change is not kept, and the test asserts that it is (site/src/lib/game-edits.core.test.ts:259, assertion line 267). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0030.md
- Notes, no row number (question): when a first tap fails for another reason, such as a server error, a second tap already sent carries a value the API never stored. It should then be refused with « trop tard » though no other phone wrote (read, not run). Its author is told and can tap again. `INVARIANTS.md:54` says "One phone's quick taps never refuse each other". Should it say so only for taps that land? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0030.md
- Notes, no row number (question): while the pirate sheet stays open, it shows its own draft over what another phone changed since (`draft ?? kept`, PirateSheet.tsx, predates the fix). A later change of that field is refused and told, as D15 asks. Should the sheet drop its draft once the write lands? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0030.md
- Notes, no row number (defect): plan.md:42 still says the cache keeps the refusal "of a round write". It now keeps that of a player change too. docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0030.md
