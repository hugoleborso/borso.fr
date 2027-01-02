---
status: done
summary: "Visual validation run 2 passes except two rows that cannot be verified, the English texts, because the app always opens in French."
artifacts:
  - docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0102.md
---

Verdict: PASS_EXCEPT_UNVERIFIABLE.

## Disclosures

- 31 (UNVERIFIABLE): the English text of the spec's error case 11 is not reachable in the browser, because the app stays in French even with `&lng=en`. It exists in `en.json` (read, not seen in the browser). docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0102.md
- 54 (UNVERIFIABLE): the English labels are not reachable in the browser, because the app stays in French even with `&lng=en`. They exist in `en.json` (read, not seen in the browser). docs/features/skull-king/expansion-cards/validation/visual-validation-2027-01-02-0102.md

## Findings

None.
