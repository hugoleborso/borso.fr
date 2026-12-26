---
status: done
summary: A member picks up to 12 source tracks on the add and edit forms, drags them into order and gives the estimated duration, and both forms fit the screen.
artifacts:
  - apps/pragma/site/src/components/organisms/SongSourceTracksField.tsx
  - apps/pragma/site/src/components/organisms/source-tracks-field.core.ts
  - apps/pragma/site/src/components/organisms/SongIdentityFields.tsx
  - apps/pragma/site/src/components/molecules/EstimatedDurationField.tsx
  - apps/pragma/site/src/components/organisms/SongSearch.tsx
  - apps/pragma/site/src/components/organisms/AddSongForm.tsx
  - apps/pragma/site/src/components/organisms/SongEditForm.tsx
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# implementation-06

Slice 6 is done, and with it the plan's six slices.

## What a member sees change beyond the source list

- **On the add form, title and artist share one row,** as on the edit form. The Deezer hits come under that row and scroll in their own box. They sat between the title and the artist before.
- **On the edit form, the hits of the song's own search open over the fields** and close on a pick, which also empties the search. They pushed the fields down before.
- **Each hit of that search shows its cover.**
- **On a phone window under 608 px high,** the add form hides the word "Statut", and the edit form writes the song's title smaller.
- **"Durée estimée" shows once a source track is there.** A song with no source track has no such field. It stays when a member removes every track after typing a duration, because that duration is still saved.
- **The Links tab shows no "Métadonnées Deezer" for a song with source tracks,** because its duration is an estimate.

## What differs from the plan

- The field takes digits alone and writes `530` as `5:30`, because the numeric keypad of an iPhone has no colon (known, not seen on a device here). `5` reads as five minutes, and `5:75` as 6:15. The plan read both as nothing.
- `SongIdentityFields.tsx` is new. `SongEditForm.tsx` passed its 300 lines.
- `moveTrack` is `orderTracks`, and each form clears its own-track fields in its own core file. The plan's rows are corrected.

## A defect found and fixed

A Deezer track picked on the edit form could be lost when another tab opened before anything was typed. The pick used `form.reset`, which leaves the form untouched, and the next render put the loaded song back. A test in `SongEditForm.test.tsx` holds it.

## Seen in the browser

Local server, in French, with real Deezer answers.

- Add form: three tracks picked without reopening the search, 11:55 shown as their sum, 5:30 typed, the song saved.
- Edit form: the third track dragged first with a held touch, a track removed with 5:30 kept, the field emptied and the sum back.
- A song with its own Deezer track took one source track. Its cover and duration became that track's.
- The catalogue shows the mosaics at 375 px.
- Both forms fit at 375 x 553, 390 x 650, 412 x 720 and 1280 x 720, measured. The edit form was measured with 12 tracks, and at the two smallest sizes under a 51-character title too. At 320 x 568 and 667 x 375 the page can scroll and its last control clears the tab bar.
- Not seen: the iOS keyboard over the form, and a new song through `/catalog/new`.

## Gates

- Core tests: 1313 passed. Coverage of the changed core and utils files 100%.
- `scripts/mutate-changed.sh`: 219 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check`, the typecheck and `pnpm build` are clean.
- `test:e2e` not run, because no `api/` or `domain/` file changed.
