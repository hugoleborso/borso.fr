# Visual validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos. The command serves each build itself on a local port. Row 12 used skull-king at http://localhost:5178/
- Run at: 2026-12-27T03:52:00Z
- Tooling: agent-browser 0.45.1, and `pnpm screens` at commit 098a33ef3
- Layout was judged from the running applications. The spec links no design.

## Test data

The data is the one each walk holds in `apps/<app>/test/screens/`. Its longest texts are imported from the limits each application enforces.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Every text the walks stretch | `longestTexts` of each `screen-walk.ts` | Ordinary words, then one unbroken word, at the limit |
| Lists | the fixtures of each application | Usual, extreme and empty |
| Empty data under a banner and offline | the walk skips it, so a temporary copy of the command added it | Eight applications, all but borso-fr, whose walk has no other data than usual |
| Real web fonts | borso-fr, last-loop-lepin, skull-king, talos load theirs from Google Fonts | A temporary copy of the command let them load |
| Faults put in a walk | a temporary edit of Pragma's walk, reverted | Another address, a missing element, an unknown request, a route not named, a reason left empty, script errors |
| Defects put back in a site | temporary edits of Pragma and Borsouvertures, reverted | The three of `spec/proof.md` |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01a | Behaviour 1 | `pnpm screens <app>` builds the site, opens every screen and sheet of its walk on the six sizes and prints the defects | Ran it on the nine applications | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/01-runs.txt` | PASS |
| 01b | Behaviour 1 | "with each data and each condition" | Read `planScreen`, then counted the measures with the skipped pairs added | `scripts/screens/screen-walk.core.ts` keeps only `plain` for `none`. Pragma makes 5832 measures, and 7020 with the pairs added | FAIL |
| 02a | Behaviour 2 | A defect is one line: the kind, the element, the measure, the screen, the size | Read the output of runs with defects | `09-faults.txt`, quoted in Notes: each defect takes two or three lines | FAIL |
| 02b | Behaviour 2 | The same defect on several sizes, data, conditions or screens is one entry that counts them | Put a defect on `train`, read the entry | One entry, `also 375x553, 390x650, 412x720, 320x568, 667x375 \| offline` | PASS |
| 02c | Behaviour 2 | A run without a defect prints one line | Ran `borsouvertures --only '^credits'`, counted the lines of both streams | 22 lines, 3656 characters. With `--skip-build` it prints one | FAIL |
| 03 | Behaviour 3 | The page scrolls, or an element scrolls outside the one list, on the four sizes marked *fits* | Put a scrolling block and a wide text on a live page | Both named at the four sizes, not at 320x568 and 667x375. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/12-live-defects/375x553.png` | PASS |
| 04a | Behaviour 4 | A text is cut by its frame, on the six sizes | Put a cut text on a live page | `cut: text "Texte", 5 of 13 px high lost` at six sizes | PASS |
| 04b | Behaviour 4 | A text shortened with "…" is not cut | Ran `vitest.screens.config.ts` | 38 of 38 pass, the ellipsis and the clamp among them | PASS |
| 05 | Behaviour 5 | A covered text or control is named on the six sizes, and content that scrolls from under a fixed bar is not | Put a band over a button on a live page, ran the browser tests | `covered: button "Couvert", 3 of 3 points` at six sizes. The fixed bar case passes | PASS |
| 06 | Behaviour 6 | A list that scrolls shows no whole row, on the four sizes marked *fits* | Put a list of 40 px with rows of 60 px on a live page | Named at the four sizes only | PASS |
| 07 | Behaviour 7 | A field is too narrow or too low for its text, on the six sizes | Put a field of 30 px on a live page, ran the browser tests for the low one | `squeezed field: input "Nom", 30 px wide` at six sizes | PASS |
| 08 | Behaviour 8 | A text or a control leaves the side of the screen, on the six sizes, a list scrolled sideways excepted | Put a text past the side of a live page, ran the browser tests | `off the side: text "Texte trop long", 94 px past` at six sizes | PASS |
| 09a | Behaviour 9 | Another address, a missing awaited element and an unknown request are defects | Put the three in Pragma's walk | Three entries in `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/09-faults.txt` | PASS |
| 09b | Behaviour 9 | A script error is a defect | Threw from a handler, a promise, a timer and an animation frame | Handler and promise named. The timer is not, in the command. The timer and the frame raise nothing once `setFixedTime` is called | FAIL |
| 09c | Behaviour 9 | A screen that did not open is a defect | Shot each coach screen of Borsouvertures as it was measured | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/09-coach-still-loading.png` | FAIL |
| 09d | Behaviour 9 | The same, for two states of Last Loop Lépin | Shot "archived race, server unreachable" and "runner, unknown" as measured | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/09-lepin-state-not-reached.png` | FAIL |
| 10 | Behaviour 10 | A declared route the walk does not name, and a route left out without a reason, are defects | Took `/studies` out of Pragma's walk and emptied the reason of `/vote` | Both lines in `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/09-faults.txt` | PASS |
| 11a | Behaviour 11 | `--only <pattern>` keeps the screens whose name matches | Ran it with `probe`, `^/app$` and `zzz` | 4 screens, 1 screen, and `no screen of pragma matches zzz` | PASS |
| 11b | Behaviour 11 | `--shots <folder>` saves a picture of each defect | Ran it on layout defects, then on screens that did not open | Layout defects have theirs. A screen that did not open has none, in borso-fr twice and in Pragma's three faults | FAIL |
| 12 | Behaviour 12 | `scripts/browser/screens.ts` prints the same measures on a live page | Ran it on a clean page of skull-king, then with one defect of each kind | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/12-live.txt` | PASS |
| 13 | Behaviour 13 | CI runs the command for each changed application, a defect blocks it, and each run ends inside ten minutes | Read `.github/workflows/ci.yml`, asked GitHub for the runs of the branch | The jobs exist, with `timeout-minutes: 10` and three shards for Pragma. The branch has no run | UNVERIFIABLE |
| 14a | Behaviour 14 | Every application has a walk | Listed `apps/*/test/screens/screen-walk.ts` | Nine walks for nine applications | PASS |
| 14b | Behaviour 14 | Every walk is clean | Ran the nine walks, then borso-fr six more times | Eight are clean. borso-fr fails in 2 runs of 7. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/01-runs.txt` | FAIL |
| 15a | Behaviour 15 | The song title taller than the list, put back, is named | Took the line limit and the small size off the title, ran the command | `no whole row: ol "01Afterglow…", rows of 49 px or more, 206 px to show them` | PASS |
| 15b | Behaviour 15 | "M'entraîner" under the banner, put back, is named | Pulled `main` up by 40 px under the banner, ran the command | `covered: text "M'entraîner", 3 of 3 points`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/15-borsouvertures/train-usual-banner-375x553.png` | PASS |
| 15c | Behaviour 15 | The accent of "À venir" cut by the top of the window, put back, is named | Took the header's room off, compared the pixels with the picture of PR #595, ran the command | `no defect`. Left the defect, right the branch: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/15-home-accent-not-named.png` | FAIL |
| D1 | Seen | Skull King: in "Mes parties", the winners of a game all eight tied run out of their card and over the next one | Looked at the sheet at 375x553 | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/D1-skull-king-winners.png` | FAIL |
| D2 | Seen | borso-fr: with the settings of Mondrian open, the line "GRAINE · …" is cut in half by the foot of the panel | Looked at the sheet at 375x553 | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/D2-mondrian-seed-line.png` | FAIL |
| D3 | Seen | Talos: on the map of the graph, long names fill the map and run through "14 liens · 2 terminés · 2 affichés" | Looked at the map at 375x553, longest names | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/D3-talos-map-names.png` | FAIL |
| D4 | Seen | Talos: in "Nouveaux liens", the date of a link with a long name shows only its top | Looked at the list at 375x553, longest names | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/D4-talos-link-dates.png` | FAIL |
| D5 | Seen | Last Loop Lépin: on the page of an archived runner, the last digit of each loop time is cut | Looked at the page at 375x553, usual data | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/D5-lepin-loop-times.png` | FAIL |
| D6 | Seen | Pragma: the walk's `/catalog` shows "Les dernières données n’ont pas pu être chargées" over songs that loaded | Looked at the page, usual and extreme, in two runs | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/check-every-screen-fits/docs/features/meta/every-screen-in-one-command/validation/visual-validation-2026-12-27-0141/D6-pragma-catalogue-error.png` | FAIL |
| I1 | Invariant | No scroll except one list or a text viewer, on every screen of the nine applications | `pnpm screens` on each | No `scrolls` entry in the nine runs, on 1092 screens and sheets. Screens of 09c and 09d were measured before they opened. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0141/01-runs.txt` | PASS |
| I2 | Invariant | No unnecessary or long text | Compared the visible texts of the branch with `main` | `git diff` of the `i18n` folders is empty, so the change adds no text. The texts already there were not reviewed | PASS |

## Notes

- **01b.** `none` is measured in the `plain` condition only. I added the banner and offline to it in a temporary copy, and no layout defect appeared in the eight applications it applies to. Either the command or the sentence of the spec has to change.
- **02a.** One defect prints as follows. The spec says one line, and `docs/standards/10-testing.md` says one entry.

  ```text
  did not open: /bars (probe missing), does not show text=Nulle part ici
      /bars (probe missing) at 1280x720, usual data
      also 375x553
  ```

- **02c.** The warnings of the build go to the terminal before the result. Every application but borso-fr printed some in the nine runs.
- **09b.** `page.clock.setFixedTime` is called before each screen opens. In a bare page, an error thrown in `setTimeout` or `requestAnimationFrame` raises `pageerror`. After `setFixedTime`, the same errors raise none, and the callback still ran.
- **09c.** The screens "coach", "coach, goal reached", "coach, crown" and "coach, grenadine" were measured at 375x553 while they showed "Chargement des ouvertures…". The command said `no defect`. This happened in a run of the coach screens alone. In the full walk, five of the seven were in that state, and a sixth had no missions yet. These entries have no `shows`, so the command had nothing to wait for. The picture shows two that had not opened and one that had.
- **09d.** "archived race, server unreachable" was measured as an empty page and "runner, unknown" as "Chargement...". Neither entry has a `shows`. I did not check what the pages show later.
- **11b.** `check-screens.ts` takes a picture only inside `measure`, so a `did not open` entry never has one.
- **13.** GitHub returned no workflow run and no pull request for the branch. Here, with other agents on the machine, the runs took 98 to 652 seconds, build included. Pragma took 652 seconds in one piece, and CI splits it in three. This says nothing certain about a CI runner.
- **14b.** The entry is `did not open: home > menu, does not show role=button[name="Fermer le menu"]`, at 1280x720. The code was the same in the seven runs. In CI it would block a pull request at random. I did not find the cause.
- **14b, the fonts.** The command blocks every address but localhost. borso-fr, Last Loop Lépin, Skull King and Talos load their fonts from Google, so it measures them in fallback fonts. `14-fallback-fonts.png` shows two screens in both. I ran the four with their real fonts. Skull King, Talos and Last Loop Lépin have no defect. borso-fr has no layout defect, but three home entries timed out while loading. So no defect is hidden today, and the measure is not of what a visitor sees.
- **15c.** The picture with the defect has the same pixels on the title as the picture D2 of PR #595. The proof reports "4 px past the top", which is a larger cut than the original one. The scan accepts a loss up to 1.5 px (`ROUNDING_PX`), and the accent loses about one row of pixels.
- **D1.** The command measures texts and controls, and these are pictures. Seen with the real fonts too.
- **D2.** The panel is a drawer its button opened, which the measure accepts over anything.
- **D3.** The names carry `data-floats-over` or sit under it, which the measure accepts. I inferred this from the standard and did not trace it.
- **D4.** The date is centred on the whole text, and the row shows the first lines only. With usual names the date is whole.
- **D5.** The time reads "525642:00", about a year for one loop, so the walk's data is wrong as well. The list hides the overflow by scrolling sideways, and the command names nothing.
- **D6.** The command did not report the notice, in either run. I did not find which read fails, nor whether the application or the walk is at fault.

## Verdict: FAIL
