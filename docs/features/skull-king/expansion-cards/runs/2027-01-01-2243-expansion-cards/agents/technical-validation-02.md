---
status: failed
summary: "Technical validation run 2 fails on one blocking local code defect, A04: when one phone corrects a bid and another the tricks of the same player, the trick count entered is lost in silence."
artifacts:
  - docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
---

Verdict: FAIL, a local code defect. No UNVERIFIABLE row.

## Blocking finding

- A04 (blocking, also R03, D08 and E02, one defect): one phone corrects a player's bid while another corrects the tricks to the bid it still shows. Both are accepted and the trick count entered is lost in silence, for +60 instead of -10 (api/src/games/game-write.core.ts:121-126, site/src/lib/round-results.core.ts:49-51). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md

## Findings

- B01 (non-blocking): the three new refusal texts name neither the player nor the value refused, which the backend standard asks for (site/src/i18n/fr.json:117-119). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
- Notes, no row number (defect, about A04): both orders need closing. When the tricks come second, the API already receives the bid seen and ignores it. When the bid comes second, `selectBidStepEdit` sends only `seen: { bid }`, so the API cannot tell that the tricks changed. The same case exists with Harry the Giant's adjustment in place of the bid (read, not run). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
- Notes, no row number (defect, about A04): the game where A04 occurs need not have the expansion. The encoding of a made bid predates this branch. The revision is what claims to close the race. docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
- Notes, no row number (defect and question): two phones renaming or recolouring one player at once still resolve to the last write in silence (`useChangePlayer`). It predates this branch, on a route the diff does not touch. Does it belong in this pull request, since the same standard covers it? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
- Notes, no row number (question): the plan's risk row on a tab still on the old bundle names the bonus writes only (plan.md:71). Such a tab now has its bids and tricks refused too, until it reloads. Should the row say so? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
- Notes, no row number (defect): plan.md:46 still names `canStartGame`, which the revision replaced with `selectTableGap`. docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-01-2357.md
