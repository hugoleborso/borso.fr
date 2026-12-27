---
status: done
summary: The eleven failed rows of the visual validation are fixed, the absence panel now stays until pressed, and the seat-coloured frame and the resource icons are kept.
artifacts:
  - docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-26-2334.md
next:
  kind: validate
---

- Fixed: 13a, 18 and D1 to D9.
- Visible change to know: the panel « Un robot a joué pour toi » stays until pressed, even when the seat came back by itself (behaviour 14).
- Dismissed, in the commit that dims the sea: the frame in the colour of the playing seat and the resource icons, because behaviour 17 keeps what no behaviour changes.
- Limit: with five answers to an offer on a phone, a name longer than two lines of 11 px is cut. Every robot name is whole in the three-answer rows looked at, and the button says each name in full.
- Not checked: Safari on an iPhone, and D10, which stays a disclosure.
- Gates: 1511 core tests, no surviving mutant. The full browser run failed five short-table tests on names under 11 px. After the fix, only `short-table.browser.test.ts` ran again, and it passed.
