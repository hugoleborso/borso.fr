---
status: done
summary: The four findings and two of the six notes of the first technical validation are fixed in code or text, one note corrected the plan, and three are dismissed with a reason.
artifacts:
  - apps/pragma/api/src/songs/song-source-tracks.core.ts
  - apps/pragma/api/src/songs/song-update.repository.ts
  - apps/pragma/api/src/songs/songs.controller.test.ts
  - apps/pragma/api/src/songs/INVARIANTS.md
  - apps/pragma/site/src/components/organisms/AddSongForm.tsx
  - apps/pragma/site/src/components/organisms/SongSearch.tsx
  - lint-rules/class-strings.js
  - docs/features/pragma/mashup-and-inspired-songs/spec/spec.md
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# implementation-07

## Fixed

- **A17.** The spec's *Database changes* block now holds the statement that ships, with the reason DSQL refuses the other one.
- **B03.** The scroll lint rule did not read a record named `*_CLASS_BY_*`. It does now, in every app. It found the two scroll areas of `SongSearch.tsx` and no other, and each names its list.
- **B04.** `AddSongForm.tsx` holds its draft in `useForm`. Nothing on screen changes.
- **E02.** Two tests make a save of one kind wait on the song's row while a save of the other kind is written. The song ends with its source tracks alone both ways.
- **An emptied duration sent alone** brings the sum back on a song with source tracks.
- **The album, the ISRCs or the Spotify track of an own track, sent alone,** is refused with 400 on a song with source tracks, as its Deezer track was. The forms always send the list, so only the assistant can meet it.
- **Gate 7d of the plan** lists the 11 files that keep `AlbumCover`.

## Dismissed

- **The listen sheet.** The plan settles it as the approved "a tap on a source track opens its listening", and the pull request shows its screenshot.
- **The merge inside the repository.** It must read the list under the lock of the transaction that writes it. Its rules are pure functions in core files, and the write touches one table.
- **A setlist with more lookups than one pass asks.** Answers are stored as they come and the next export continues. The plan's risk register accepts it, and the real time for many 12-track songs stays unknown.
- **No line under the disabled add button.** The title is the page's one required field and has the focus on opening. A new sentence there is the operator's call.

## Seen in the browser

Local server, in English, at 375 px. A song was added from its own Deezer track, and another from one source track with its duration shown as 3:41.

## Gates

- Core tests: 445 passed, coverage of the changed core file 100%. Lint rule tests: 1137 passed.
- `test:e2e`: 787 passed.
- `scripts/mutate-changed.sh`: 46 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean.
