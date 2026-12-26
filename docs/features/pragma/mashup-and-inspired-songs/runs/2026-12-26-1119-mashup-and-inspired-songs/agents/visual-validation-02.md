---
status: failed
summary: Visual validation run 2 on 4900e3dc6 is FAIL, with five failed rows (D3, D4, D5, I2, I4), no UNVERIFIABLE row and three questions in its Notes.
artifacts:
  - docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md
  - docs/features/pragma/mashup-and-inspired-songs/runs/2026-12-26-1119-mashup-and-inspired-songs/agents/visual-validation-02.md
  - docs/features/pragma/mashup-and-inspired-songs/runs/2026-12-26-1119-mashup-and-inspired-songs/state.json
  - docs/features/pragma/mashup-and-inspired-songs/runs/2026-12-26-1119-mashup-and-inspired-songs/journal.md.jsonl
---

Verdict: FAIL. Report: `docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md`. D4 and D5 are local code defects the fix round brought, so the workflow starts a fix round. D3, I2 and I4 repeat the first report on its 256-character data, and the validator leaves their triage against behaviour 44 of `docs/features/pragma/screens-fit/spec/spec.md` to the main session.

## UNVERIFIABLE rows

None.

## Failed rows and questions of the Notes

- D3 — FAIL. A catalogue row with a title at its bound is taller than the screen. Nothing in the diff since the first report touches the catalogue row, and it measures the same (256 W: 1102 px at 375 × 812). The fix round dismissed the row under behaviour 44 of `docs/features/pragma/screens-fit/spec/spec.md`, which says "A longer name still shows whole, and the page may then scroll". The row is kept as FAIL on the data of the first report. Whether behaviour 44 closes it is the triage of the main session. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- D4 — FAIL. On the edit form at 1280 × 720, "Supprimer" touches the bottom edge of the window. With four source tracks or more the button spans 676 to 720 of 720. The Identité section now fills the window. The button is not cut, and it has no margin under it. The phones keep 3 px between the button and the tab bar. `/catalog/new`, a route no screen links to, shows the same with "Durée estimée" at 676 to 720. `/catalog/add` does not. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- D5 — FAIL. On the song page the rules between source tracks run past the block's column. The list spans 10 to 365 at 375 wide and 262 to 970 at 1280 wide, where the heading row, the covers, the durations and the "Énergie de base" card span 16 to 359 and 268 to 964. The list takes 6 px of negative margin on each side so the focus ring of D1 has room, and its rules take those 6 px too. Board A and the form keep the rules inside the column. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- I2 — FAIL. No scroll, song page, Info tab. A title and an artist of 60 characters with 12 source tracks fit on the four screens. With the 256-character title and artist of the test data the page still scrolls (793 in 553 in words, 1170 in 553 and 1074 in 720 at 1280 wide with 256 W), because the header's title and artist still wrap with no limit. The fix round dismissed the row under behaviour 44, which asks the page to fit up to 60 characters. The row is kept as FAIL on the 256-character data, for the main session to triage against behaviour 44. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- I4 — FAIL. No scroll, edit-song form. Same as I2 for the edit header. A title of 60 characters fits on the four screens. The 256-character title scrolls the page (843 in 553 and 766 in 720 at 1280 wide in words, 1276 in 553 and 1010 in 720 with 256 W). (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- Notes question 1 — while a row is dragged it is drawn at 40% opacity with no background, so for a moment its text shows over the text of the row it crosses (`q4-touch-drag.gif`, first third). The plan says the list follows the instruments list. Should a dragged row hide what is under it? (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- Notes question 2 — in the search, the version stands on its own line under the hit, after the album and the duration, as the existing search drew it before this change. In the rows it follows the title. Should the hit read "Tout donner (Pilule violette)" too? (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
- Notes question 3 — `/catalog/new` draws a second form that adds a song, with the same "Sons d'origine" list, and no screen links to it. Should it stay reachable? (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1528.md)
