# A search stops when its field leaves the screen

## Goal

`main` stays green, and a member who closes a search never triggers it afterwards. The smallest change is one timer that every search field shares and that ends with the field.

## Why

The `full-suite` run of `127b2139a` failed on Pragma with every test passing (run 51980739745). `InspirationForm` waited 400 ms before searching, the test ended first, and the timer then wrote to a form that was gone. Seven fields of Pragma carried a copy of that timer, and the search of Talos carried its own. Only `SetlistSongPicker` stopped it.

## Behaviour

1. A search starts once the typing has stopped for the delay of its field. The delays do not change.
2. When the field leaves the screen, a search that was waiting never starts.
3. The seven fields of Pragma and the search of Talos hold behaviours 1 and 2 through `packages/shared/settled-value/`, which is the one place that owns the timer.

## Out of scope

- The look, the texts and the delays of the fields.
- The timers of `debounce.utils.ts` in Pragma's adapters, which live as long as the page.
