---
status: done
summary: Technical validation run 1 passes with no blocking finding, one non-blocking finding and two open questions.
artifacts:
  - docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2339.md
---

Verdict: PASS. No UNVERIFIABLE row.

## Findings

- B01 (non-blocking): `Jouer` greys with no reason shown when the switch is turned off with more than 70 players seated (site/src/components/organisms/HomeScreen.tsx:204). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2339.md
- Notes, no row number (question): `site/src/lib/game-socket.hook.ts` carries `@FollowsBlueprint hook-socket-feeding-the-query-cache` and no longer has the closed check in `open` that the blueprint's description names; its cleanup cancels the timer instead, and a test holds the behaviour. Should the blueprint in `apps/banana-rush` take the same form? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2339.md
- Notes, no row number (defect and question): two phones changing one player's bid or tricks still resolve to the last write in silence. The plan names it as predating this branch, and the spec covers bonuses only. Does the repository's concurrency invariant need its own change for those fields? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2339.md
