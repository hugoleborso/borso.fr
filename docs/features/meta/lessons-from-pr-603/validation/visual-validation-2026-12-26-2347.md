# Visual validation — Friction inventory of PR #603, "What a member can check"

- Spec: [`../inventory.md`](../inventory.md)
- App: pragma, at http://localhost:5174/
- Run at: 2026-12-26T23:58:00Z
- Tooling: agent-browser 0.45.1, its pages driven and timed by scripts over CDP
- Continues: [`visual-validation-2026-12-26-2316.md`](./visual-validation-2026-12-26-2316.md)

Only rows D1, 08, 09 and 11 of that report, and item 5 of the section, were checked. Items 2 to 4 were not run again beyond row 11, and the invariants per screen were not run.

## Test data

The data is that of [`visual-validation-2026-12-26-2316.md`](./visual-validation-2026-12-26-2316.md). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Song title, shown by the undo offer | `export const SONG_TEXT_FIELD_MAX_LENGTH = 256;` at `apps/pragma/domain/input-limits.core.ts:14` | "Everything I Wanted to Say Before the Rain", 42 letters, to see what an ordinary long title loses |
| People signed up for a concert | The seed has none | Two, both named Anna, created through the public sign-up form |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | The undo offer leaves the setlist readable | Remove the song of 256 letters W, then the one of 256 letters in words, at 375 x 667 | The offer is 58 px high, from 473 to 531 px. It was 358 px. The Songs, Lineup and My part tabs, *Order* and *Add songs* at the bottom are all clear of it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-W-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-words-375x667.png` | PASS |
| 08 | What a member can check | "Each field of Pragma that asks a server for songs or places [...] start once the typing has stopped, and send nothing once their screen is closed". The wished song of the sign-up follow-up | The app never opens this sheet, so the served bundle was rewritten in the browser to set `IS_FOLLOW_UP_ASKED` to true. Sign up, type 11 characters 180 ms apart, wait. Sign up again, type 10, press *Skip* | 0 requests while typing, then 1, 613 ms after the last key. Sheet closed 65 ms after the last key: 0 requests in 2.5 s. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/followup-settled.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/followup-closed.png` | PASS |
| 09 | What a member can check | "Each field of Pragma that asks a server for songs or places". The fields that filter a list already on the page are outside the claim | Type in the catalog search, in *Search concerts* of *Choose songs*, and in *Name or email* of the *Signed up* tab. Count every call to `/api/` while typing and for 2.5 s after | 0 requests in all three. The catalog goes from 9 rows to 5, then 1. "zz" gives "No concert matches." "annx" goes from 2 people to 0. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/filter-catalog.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/filter-practice-setlists.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/filter-registrations.png` | PASS |
| 11 | What a member can check | "the undo offered after a song leaves a setlist shows for 6 seconds" | Remove "Slow Burn" at 375 x 667 and at 1280 x 720, and the two titles of 256 letters at 375 x 667 | On screen 5,974 ms, 5,951 ms, 5,980 ms and 5,956 ms, read once per animation frame. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-short-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-short-1280x720.png` | PASS |
| 20 | What a member can check | "In Pragma, the undo offer keeps to two lines, whatever the length of the title." | Remove "Slow Burn", 256 letters W and 256 letters in words at 375 x 667 and on the six screens, and the title of 42 letters at 375 x 667 and 1280 x 720 | Never over 2 lines, and never over 58 px high. *Undo* is whole, and nothing passes the right edge. On the six screens, *Undo* put the song back each time. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-W-320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-W-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-W-412x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-W-667x375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-W-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-words-1280x720.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2347/undo-title42-375x667.png` | PASS |

## Notes

- **08**: this row proves the field, not a path a member has. No member can open the sheet while the operator's pause stands (row 14 of the spec).
- Question: with a title of 256 letters, the two lines hold only the start of the title, and "removed from the setlist" is cut. A title of 42 letters keeps "removed from th…" at 375 px, and the whole sentence at 1280 px. The offer still names the song and *Undo* still works. Should the title be cut first, so that "removed from the setlist" always shows?

## Verdict: PASS
