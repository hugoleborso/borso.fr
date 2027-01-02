---
status: failed
summary: "Technical validation round 3 fails on one blocking defect, A03: a name typed and put back stays in the open pirate sheet and hides the name another phone gave."
artifacts:
  - docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0111.md
---

Verdict: FAIL, a local code defect. No UNVERIFIABLE row and no numbered non-blocking finding.

## Blocking

- A03 (also R03, D04, one defect): a name typed and put back stays in the open pirate sheet after the sheet's next change is answered. It hides the name another phone gave, and the next rename is refused though its author never saw that name (PirateSheet.tsx:58-64, 85). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0111.md

## Findings

- Notes, no row number (defect): A03 has the same cause as a name emptied and left empty: `selectRename` answers null, so the field stays empty while the sheet is open (read, not run; it predates the branch). docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0111.md
- Notes, no row number (question): the test of D05 writes the height of the badge, 16 px, and its overhang, 4 px, as numbers instead of reading them from `CardTile.tsx`. A taller badge would cover the digit again and leave the test green. Should it read them? docs/features/skull-king/expansion-cards/validation/technical-validation-2027-01-02-0111.md
