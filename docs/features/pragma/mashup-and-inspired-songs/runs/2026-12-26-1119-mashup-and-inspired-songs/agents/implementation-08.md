---
status: done
summary: The non-blocking finding and three of the five notes of the second technical validation are fixed, and two notes are dismissed with a reason.
artifacts:
  - apps/pragma/site/src/components/organisms/AddSongForm.tsx
  - apps/pragma/site/src/components/organisms/SongEditForm.tsx
  - apps/pragma/site/src/lib/form-values.utils.ts
  - apps/pragma/site/src/routes/catalog/AddSongPage.test.tsx
  - apps/pragma/api/src/songs/songs.controller.test.ts
  - lint-rules/no-arbitrary-tailwind-value.test.js
---

# implementation-08

## Fixed

- **B04, visible on screen.** While the title is empty, "Donne un titre au morceau." / "Give the song a title." stands beside the disabled add button. The previous round left this to the operator. Standard 06 asks for the line, and `CLAUDE.md` says a defect the work finds is fixed in the same pull request. The pull request must list it, because it adds a text the operator did not ask for.
- **Copying a draft field by field.** The add form and the edit form write each field that changed through `listChangedFields`, so a field added later cannot be forgotten.
- **The ISRCs alone** are now one of the saves the controller test refuses on a song with source tracks. It replaces the case that sent them with a Spotify track.
- **The colour lint rule** has its own case for a `*_CLASS_BY_*` record.

## Dismissed

- **One Spotify lookup before a refused save.** Checking earlier would add a read to every accepted save of that kind. Only the assistant can send one, and the conditional write must decide anyway.
- **The listen sheet in the pull request.** The plan's risk register already asks for its screenshot there. No pull request exists yet.

## Seen in the browser

Local server. The line was read at 375 px in French, where it takes two lines, and in English at 375 px and 1280 px. The page does not scroll at 375 px. The line leaves once a title is typed.

## Gates

- Core tests: 1227 passed, coverage of the new pure file 100%. The colour rule's tests: 20 passed.
- `test:e2e`: 52 passed, in the one file the change touches.
- `scripts/mutate-changed.sh`: 6 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean.
