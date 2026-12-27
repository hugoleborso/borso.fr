# Visual validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Continues: [`visual-validation-2026-12-27-0141.md`](./visual-validation-2026-12-27-0141.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos. The command serves each build itself on a local port
- Run at: 2026-12-27T13:50:00Z
- Tooling: agent-browser 0.45.1 is installed and was not needed. The rows are about `pnpm screens`, which drives its own Chromium, at commit 20522b28c
- Layout was judged from pictures of the running applications. The spec links no design.

## Test data

The data is the one of [the report before](./visual-validation-2026-12-27-0141.md#test-data). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Pages that stop answering | Behaviour 13 of the spec | No frame, a freeze, a crash, a reload in a loop, put on Pragma's `/bars` by a temporary edit of its walk |
| A page without a frame, with and without a list | The same | A small page of one paragraph, then the same page with a list of 20 rows that scrolls |
| Designs of behaviour 17 | The same | A button under a band, a long text, a shortened text and a wide axis, each with and without its attribute or role |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01b | Behaviour 1 | "with each data and each condition" | Ran Pragma, pictured each measure at 375x553 | `none` is now measured under the banner and offline. Pragma makes 7038 measures, against 5832 before. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/01-runs.txt` | PASS |
| 02a | Behaviour 2 | "A defect is one entry of two or three lines: the kind, the element, the measure, then the screen and the size, then everywhere else it shows" | Read the output of runs with defects | Every entry of a screen has two or three lines. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-faults.txt` | PASS |
| 02c | Behaviour 2 | "A run without a defect prints one line" | Ran `borsouvertures --only '^progress$'` with its build, counted both streams | One line on the output, none on the errors | PASS |
| 09b | Behaviour 9 | A script error is a defect | Threw from a timer, an animation frame, a handler and a promise | The four are named. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-faults.txt` | PASS |
| 09c | Behaviour 9 | The coach screens of Borsouvertures are open when measured | Pictured each one as measured, in the whole walk and in three runs of the coach screens alone | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-coach-screens.png` | PASS |
| 09d | Behaviour 9 | "archived race, server unreachable" and "runner, unknown" of Last Loop Lépin are open when measured | Pictured both, plain and offline | They show "Le serveur ne répond pas pour l'instant." and "Coureur introuvable." `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-lepin-states.png` | PASS |
| 09e | Behaviour 9 | Another address, a missing element, an unknown request, a screen that still loads, one that shows nothing, a read refused with 503 and a failure nobody asked for are defects | Put the seven in Pragma's walk, with `aria-busy` and the text "On s'accorde…" for the loading | Each is named. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-faults.txt` | PASS |
| 10a | Behaviour 10 | A declared route the walk does not name, and a route left out without a reason, are defects | Took `/studies` out of Pragma's walk and emptied the reason of `/vote` | Both lines are in `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-faults.txt` | PASS |
| 10b | Behaviour 10 | "An application without `<Route>` lists its routes in its walk, typed by its own table, and each names the screen that opens it" | In Mois des Darons, gave a route an unknown screen, then took a route out | `the route standings is opened by gone, which no screen is`, then the type error `Property 'assistant' is missing` | PASS |
| 11a | Behaviour 11 | `--only`, `--shard` and `--skip-build` work, and a pattern that matches no screen fails | Ran each | `no screen of pragma matches zzz`, exit 1. The three parts of Banana Rush make 228, 216 and 216 measures, the 660 of the whole. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/11-options.txt` | PASS |
| 11b | Behaviour 11 | `--shots <folder>` saves a picture of each defect | Ran it on screens that did not open, then on layout defects | Each has its picture, such as `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/11-blank-screen-shot.png`. A page that no longer answers has none | PASS |
| 13a | Behaviour 13 | "CI runs the command for each application a pull request changes, and a defect blocks it. Each run ends inside the five minutes" | Read `.github/workflows/ci.yml`, asked GitHub for the runs of the branch | The jobs exist, with four walks split. No run of the branch was found | UNVERIFIABLE |
| 13b | Behaviour 13 | "A page that draws no frame is still measured" | Stopped the frames on Pragma's `/bars`, then on a small page with and without a list | With a list that scrolls: 0 measures, and `freezes, crashes or reloads on its own`. Without the list: 12 measures. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1235/13-no-frame.txt` | FAIL |
| 13c | Behaviour 13 | "one that freezes, crashes or reloads while it is measured is named, and the walk goes on" | Froze, crashed and reloaded `/bars`, with a sound screen in the same walk | The three are named, and the sound screen has its measures. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-faults.txt` | PASS |
| 14b | Behaviour 14 | Every walk is clean | Ran the nine walks, then borso-fr seven more times | `no defect` in the nine, on 1097 screens and sheets, and in the seven. The measure reads Pragma's texts in a wrong font, see 15c. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/01-runs.txt` | PASS |
| 15c | Behaviour 15 | The accent of "À venir" cut by the top of the window, put back, is named | Took the header's room off as in the last run, ran the command twice | `no defect`, and the accent loses its first row of pixels. Above the defect, below the branch: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1235/15-home-accent-still-not-named.png` | FAIL |
| 16 | Behaviour 16 | "A banner the walk raises and no screen shows is a defect" | Gave Mois des Darons a banner no screen shows | `the banner of the walk shows on no screen`, exit 1. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/11-options.txt` | PASS |
| 17a | Behaviour 17 | "A menu, a tooltip, a popover, a dialog and an opened drawer may cover the page" | Put a band over a button as each of the five, then as a plain block, a `role=status` and a closed drawer | The five are accepted. The three others are named as `covered` | PASS |
| 17b | Behaviour 17 | The four attributes state a choice of design, "and nothing else is forgiven" | Put each design with and without its attribute | Accepted with it. Named without it, as `covered`, `scrolls`, `cut` and `scrolls sideways`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/09-faults.txt` | PASS |
| D1 | Seen | Skull King: the eight winners of a game stay in their card | Looked at "Mes parties" on the five phone sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/D1-skull-king-winners.png` | PASS |
| D2 | Seen | borso-fr: the settings of Mondrian cut no line at their foot | Looked at the settings on the six sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/D2-mondrian-settings.png` | PASS |
| D3 | Seen | Talos: long names stay clear of the count on the map | Looked at the map on the phone sizes, usual and longest names | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/D3-talos-map.png` | PASS |
| D4 | Seen | Talos: the date of a new link with a long name is whole | Looked at the list on the six sizes, longest names | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/D4-talos-link-dates.png` | PASS |
| D5 | Seen | Last Loop Lépin: the loop times of an archived runner are whole | Looked at the page on the six sizes | They read "42:00". `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/D5-lepin-loop-times.png` | PASS |
| D6 | Seen | Pragma: `/catalog` shows no failure over songs that loaded | Looked at the page with each data, under the banner, and on its "unread" screen | The notice shows on "unread" only. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-1235/D6-pragma-catalogue.png` | PASS |

## Notes

- **13a.** GitHub returned no workflow run and no pull request for the branch. The jobs have `timeout-minutes: 10`, so nothing in the workflow stops a run at five minutes. Here the longest walks, in one piece and without their build, took 254 s for Pragma and 238 s for Archipel. CI splits them in three and in two. This says nothing certain about a CI runner.
- **13b.** The three pages of the probe gave this.

  ```text
  no list, no frame | 12 measures | no defect
  a list, frames    | 12 measures | no defect
  a list, no frame  | 0 measures  | did not open: freezes, crashes or reloads on its own
  ```

  `scanLayout` ends on two `requestAnimationFrame` without a time limit when something on the page scrolls (`scripts/screens/layout-scan.ts:604-609`). `SETTLE` in `walk-screens.ts` has such a limit. The test "measures a page that draws no frame" uses a page where nothing scrolls. The screen also holds the walk for the 120 s of `VISIT_LIMIT_MS`, twice.
- **15c.** The command does not read the font the page draws. `readInk` copies `getComputedStyle(element).font` into a canvas. Pragma's `body` sets `font-variant-numeric: tabular-nums`, and Chromium then returns an empty string. The canvas refuses it and keeps the font it had. On Pragma's home this holds for 77 texts out of 77. For the title with the defect, a canvas in its default font puts the top of the ink at 2 px, inside the screen. In the font drawn, `500 19px "Newsreader Variable"`, it is at -1 px.
  - With the font built from its weight, size and family in a temporary copy, the same build gives `cut: text "À venir", 1 px past the top of the screen`, at 375x553 and 320x568, with each data. So the tolerance of 0.5 px is right and the font is the cause.
  - The same copy names four fields on Pragma as it is on the branch: "Solo, intro…" (83 px in 78), "Prénom ou email" (122 in 99), "Chercher ou créer un morceau" (221 in 190) and "Nom du bar, puis la ville" (173 in 156). I looked at three of them, and their text shows whole, because it runs into the padding on the right. They will appear once the font is fixed.
  - Archipel's `body` sets `lining-nums`. With the same copy its walk stays clean.
  - The runs are in `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-1235/15-home-accent.txt`. `spec/proof.md` says the smaller cut is now held by a test. The test passes, and the defect in the application is still not named.
- Question: a page that freezes, crashes or reloads has no picture with `--shots`. A frozen or crashed page cannot be pictured. Is the entry alone enough?

## Verdict: FAIL
