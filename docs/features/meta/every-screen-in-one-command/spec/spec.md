# Every screen of an application checked by one command

## Goal

A check that every screen fits costs one command, and no agent opens screens one by one. The operator said on 2026-12-26 that the visual passes of PR #595 cost far too many tokens. The visual validator runs the command first, reads its short list, then opens only the screens that need an eye. The command equips the validator and does not replace it.

## Data shape

- `ScreenWalk`, one per application in `apps/<app>/test/screens/screen-walk.ts`. It names the screens to open (address, steps to take, what the screen shows, the sheets to open on it), the routes left out with their reason, the clock, the banners and the longest text each field accepts.
- `Answers`, a function per API route, typed by the application's own API types. The command serves them in place of the API, so no server and no database run.
- `ScreenData = 'usual' | 'extreme' | 'none'`. `extreme` stretches each named field to its longest, one item in ordinary words and the next in one unbroken word, and gives lists of twelve items or more. `none` empties every list.
- `Condition = 'plain' | 'banner' | 'offline'`.
- `Defect`: the kind, the element, the measure. The command adds the screen, the size, the data and the condition.

## Behaviours

1. `pnpm screens <app>` builds the site, opens every screen and sheet of its walk on the six sizes of `SCREENS`, with each data and each condition, and prints the defects.
2. A defect is one entry of two or three lines: the kind, the element, the measure, then the screen and the size, then everywhere else it shows. The same defect on several sizes, data, conditions or screens is one entry. A run without a defect prints one line.
3. The page scrolls, or an element scrolls outside the one list. This is the measure of `SCROLL_SCAN`, with its flattening of `display: contents`, on the four sizes marked *fits*.
4. A text is cut by its frame, on the six sizes. A text shortened with "…" is not cut.
5. A text or a control stays covered by something drawn over it, on the six sizes. Content that scrolls out from under a fixed bar is not covered.
6. A list that scrolls shows no whole row, on the four sizes marked *fits*.
7. A field is too narrow or too low for its text, on the six sizes.
8. A text or a control leaves the side of the screen, on the six sizes. A list scrolled sideways is not concerned.
9. A screen that did not open is a defect: another address, an awaited element that is missing, a script error, a request the answers do not know. So is a screen that still loads, that shows nothing, or that shows a failure nobody asked for. The loading texts come from the French locale of the application, each key named `loading`, and `aria-busy` counts too. A read that fails with a 5xx is one. `wrongScreens` names the failure screens of the application, and a screen walked for its failure says `isFailed`.
10. A route the application declares and its walk does not name is a defect. So is a route left out without a reason. An application without `<Route>` lists its routes in its walk, typed by its own table, and each names the screen that opens it.
11. `--only <pattern>` keeps the screens whose name matches, and `--shots <folder>` saves a picture of each defect, for the look case by case. `--shard <n>/<count>` walks one part, and `--skip-build` measures the last build again. A pattern that matches no screen fails.
12. `scripts/browser/screens.ts`, which the visual validator runs on a live page, prints the same measures.
13. CI runs the command for each application a pull request changes, and a defect blocks it. Each run ends inside the five minutes the operator set for CI, and the longest walks are split over several runners for it. A page that draws no frame is still measured, and one that freezes, crashes or reloads while it is measured is named, and the walk goes on.
14. Every application has a walk, and every walk is clean. A defect the command finds on `main` is fixed here.
15. Defects of PR #595, put back in the code, are named by the command.
16. A banner the walk raises and no screen shows is a defect.
17. A menu, a tooltip, a popover, a dialog and an opened drawer may cover the page. Four attributes state any other choice of design, and nothing else is forgiven: `data-text-viewer` a long text opened on purpose, `data-opens-text` the control that opens the whole of a shortened text, `data-scrolls-sideways` a time axis, `data-floats-over` a layer drawn over a board, a point data places, or an answer the reader closes. `docs/standards/10-testing.md` says when each applies.

## Out of scope

- Comparing images (operator, 2026-12-26).
- The concert ticket of Pragma's public landing, which the operator keeps as it is.
- The marks on scrolling components and the shared design system, which are the next pull request.
- Whether a text is useful, and any other judgement of taste. The visual validator keeps them.
- The fonts an application loads from another site. The page reaches no other address, so it is measured in the fallback fonts.
- A phone with its keyboard open, and Safari's own engine. `scripts/iphone.sh` covers both.
