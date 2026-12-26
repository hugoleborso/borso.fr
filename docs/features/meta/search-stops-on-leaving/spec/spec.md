# A search stops when its form closes

## Goal

`main` stays green, and a member who closes a form never triggers the search they left. The smallest change is one timer that every search field shares and that ends with the form.

## Why

The `full-suite` run of `127b2139a` failed on Pragma with every test passing (run 51980739745). `InspirationForm` waited 400 ms before searching, the test ended first, and the timer then wrote to a form that was gone. Seven fields of Pragma carried a copy of that timer, and the search of Talos carried its own. Only `SetlistSongPicker` stopped it.

## Behaviour

1. A search starts once the typing has stopped for the delay of its field. The delays do not change.
2. When the form, the sheet or the page that holds the field closes, a search that was waiting never starts.
3. A typed text and its search stay together or leave together, when a tab hides the field while its form stays open. The *Add songs* sheet and the inspiration form keep both, so a member who comes back sees the results of the text in the field. The *Add songs* sheet lost the search alone before. The form that edits a song drops both, as before.
4. The seven fields of Pragma and the search of Talos hold behaviours 1 to 3 through `packages/shared/settled-value/`, which is the one place that owns the timer.
5. A search field takes no more letters than its API accepts. Before, a longer text was refused with a message that asked to try again. A title carried from the search of the songs to *Add a song* is cut at the same length.
6. The sheet that asks for a song on the vote page shows its title once. Neither that sheet nor the follow-up sheet draws an empty list when nothing is found.
7. The inspiration form scrolls nowhere but through its list of results, also with its own refusal shown, under one notice at 375 by 553 or none. The *Note* field starts on one line, grows with its text, and scrolls inside itself once the form is full.
8. The two fields of the *Passage* step stay level when a label wraps, at 320 px wide.
9. The *Sur Deezer* heading of the *Add songs* sheet lines up with the songs under it.

Behaviours 5 to 9 fix what the visual validation of 2026-12-26 found on the screens this change touches.

## Out of scope

- The look and the delays of the fields, apart from behaviours 6 to 9.
- The timers of `debounce.utils.ts` in Pragma's adapters, which live as long as the page.
