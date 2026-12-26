---
status: failed
summary: Visual validation run 1 on 796daacb9 is FAIL, with five failed rows (D1, D2, D3, I2, I4), two UNVERIFIABLE rows (07, I7) and two questions in its Notes.
artifacts:
  - docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md
  - docs/features/pragma/mashup-and-inspired-songs/runs/2026-12-26-1119-mashup-and-inspired-songs/agents/visual-validation-01.md
  - docs/features/pragma/mashup-and-inspired-songs/runs/2026-12-26-1119-mashup-and-inspired-songs/state.json
  - docs/features/pragma/mashup-and-inspired-songs/runs/2026-12-26-1119-mashup-and-inspired-songs/journal.md.jsonl
---

Verdict: FAIL. Report: `docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md`. The failed rows are local code defects, so the workflow starts a fix round.

## UNVERIFIABLE rows

- 07 — UNVERIFIABLE. The cover atom is shared, and four surfaces were checked. Home, sessions, practice mode, the vote page and scene mode also draw song covers and were not opened with a song that has source tracks. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- I7 — UNVERIFIABLE. The setlist header gained the "absents de Spotify" line and its sheet. Both were seen at 375 × 812 with two absent tracks, and were not shot on the six screens or with a long list. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)

## Failed rows and questions of the Notes

- D1 — FAIL. The row button is as wide as its list, and the list clips what passes its box. Only the top and bottom lines of the ring show, and the first row loses its top line too. The handle and remove buttons of the form's rows sit inside the row and keep their ring. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- D2 — FAIL. The title and artist of a source-track row wrap with no limit. The API accepts 256 characters for each (`sourceTrackInputSchema`), and the assistant's `save_song` can write them. At that length a row is taller than the list that holds it on every screen checked, so no scroll position shows the row's title start together with its cover, duration or remove button. A real Deezer title of 68 characters, "Infinity Repeating (2013 Demo) [feat. Julian Casablancas+The Voidz]", was not shot on its own. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- D3 — FAIL. The catalogue row wraps title and artist with no limit and centres the cover and the status on the row's height. With 256 W the row passes the 812 px screen. With 256 characters in words it takes about 520 px and still fits. A song with no source track behaves the same, so the cause is the row, older than the mosaic. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- I2 — FAIL. The header's title and artist wrap with no limit and push the tabs and the Info tab down. The page then scrolls, which the hook reported as "the page scrolls down: 1275 px in 812 px, 170 px of it one list". A song with a 256-character title and no source track scrolls too (1237 px in 812), so the cause is the header, older than the "Sons d'origine" block. `scripts/browser/screens.ts` printed "scrolls nowhere" for the same page at 375 × 553, which the kaizen log records. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- I4 — FAIL. The edit header repeats the title in its back link and in its heading, both unwrapped to any length. At 375 × 553 and 390 × 650 the Identité fields start below the fold and the page scrolls to reach them. Same age as I2. (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- Notes question 1 — board A writes the first source track as "Tout donner (Pilule violette)", and the app writes "Tout donner". The Deezer hit carries "(Pilule violette)" as a separate version label, which the row drops. Two versions of one song, such as "Thunderstruck" and its live recording, then read the same in the list. Should the row show the version label? (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
- Notes question 2 — the spec's test strategy says the Spotify export is not walked because no local server holds a Spotify connection. The local server has a fake Spotify (`/api/__test/spotify/connection`), and rows 15, U4 and E8 were walked on it. Should the spec say so? (docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439.md)
