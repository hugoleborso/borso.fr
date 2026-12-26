---
status: done
summary: The plan maps the 15 spec decisions, the edge cases and the analytics onto pragma in six slices, with gates run on the base, and corrects the spec's migration SQL, which DSQL refuses.
artifacts:
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# technical-conception-01

The plan is written and no question blocks implementation.

## What the plan settles that the spec did not

- The spec's `ALTER TABLE song ADD COLUMN source_tracks text NOT NULL DEFAULT '[]'` is refused by `@aws/dsql-lint` (`add_column_constraint`, measured on a stub). The plan's column is nullable `text`, and a null reads as an empty list.
- The spec names an "existing listen dialog". The site holds none (`grep -rn ListenDialog apps/pragma/site/src` prints nothing). The plan opens the existing `Sheet` with the existing `ListenRow` for the tapped track. This is an assumption a reviewer may want the operator to see.
- `PUT /api/songs/:id` and `save_song` are partial saves. The plan holds "source tracks or an own track, never both" in the UPDATE itself: a save of source tracks alone clears the own track, and a save of an own track alone on a song with source tracks answers 400.
- A member save and the lookup pass both rewrite the JSON list. Both are read-merge-write transactions that claim the song row first.
- `.omit()` throws on a refined zod object (measured on zod 4.6.7), so the cross-field refinement goes last, on the exported route schemas.

## Gates run on commit 2f73031fc

- `pnpm build`: built.
- Both DSQL migration checks on a stub of the plan's statement: exit 0. The linter on the spec's statement: exit 1.
- Core tests, 13 of the 18 planned files exist: 152 tests passed.
- `back-e2e`, three files: 57 tests passed. `back-e2e-assistants`, two files: 11 tests passed.
- Five greps measured, their base and expected counts are in gate 7 of the plan.

## Slices

1. Domain rules of a source track, and the vocabulary
2. API: store source tracks on a song and refuse the three bad saves
3. API: the lookup pass and the playlist export read source tracks
4. Site: the composed cover everywhere a song's cover shows, and the off-Spotify list by track
5. Site: the "Sons d'origine" block of the song page with its listen sheet
6. Site: the source list, the search sheet and the estimated duration on the add and edit forms
