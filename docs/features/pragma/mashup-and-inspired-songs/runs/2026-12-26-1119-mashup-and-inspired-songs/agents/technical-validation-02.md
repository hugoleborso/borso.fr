---
status: done
summary: Technical validation round 2 on 6858ead24 is PASS, with no blocking finding, no UNVERIFIABLE row, one non-blocking finding and five notes.
artifacts:
  - docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md
---

Verdict: PASS. Report: `docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md`.

## UNVERIFIABLE rows

None. `grep -n UNVERIFIABLE` on the report prints nothing.

## Non-blocking findings and notes

- B04 — the add-song button is disabled until a title is typed and no line beside it says what is missing. Pre-existing. Commit `5b6f0419a` leaves it out and names the reason: a new sentence on that screen is the operator's call. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md)
- Notes 1 — Commit `6858ead24` dismisses three notes of the earlier report. Two of its reasons were checked and hold. "The merge under the song's lock belongs to the repository": row B08. "An export with more lookups than one pass asks continues at the next export, as the plan's risk register accepts": the register says "Answers are stored as they come, so the next export continues" (plan.md:113), and `it('refuses while a source track of the setlist gets no answer')` stands at api/src/setlists/setlist-spotify-playlist.controller.test.ts:358. The third, "the listen sheet is settled by the plan and shown in the pull request", has a half no command can check today: the plan does describe the sheet (row Q9), and the pull request does not exist yet. Will its body show the sheet? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md)
- Notes 2 — `writeDraft` (AddSongForm.tsx:65-73) copies the seven fields of `AddSongDraft` one `setFieldValue` at a time. A field later added to `AddSongDraft` and forgotten there would typecheck and be dropped on every whole-draft write. Would one `form.reset` or a loop over the draft's keys hold that by construction? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md)
- Notes 3 — The controller test of row D02 never sends the ISRCs alone, although `INVARIANTS.md` names that test for "only the album, the ISRCs or the Spotify track". The unit test and the probe cover it. Should the controller list gain `{ isrcs: [ISRC] }`? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md)
- Notes 4 — `docs/standards/08-styling.md` now says the colour rule (`borso/no-arbitrary-tailwind-value`) also reads a `*_CLASS_BY_*` record. Both rules share `CLASS_CONSTANT_PATTERN`, so it holds by construction, but only the scroll rule's test has a `_CLASS_BY_` case. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md)
- Notes 5 — A save naming an own-track field alone on a song that holds source tracks still asks Spotify about its ISRCs before the write refuses it (`withResolvedSpotifyTrack`, songs.service.ts:80-89, then `updateSong`). Only the assistant tool can send it. Is one wasted lookup per refused save acceptable? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1416.md)
