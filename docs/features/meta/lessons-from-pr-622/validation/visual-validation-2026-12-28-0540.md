# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king and talos
- Rows run here: behaviour 6 (rows 06a to 06f), whose two checks guard the eight, and for Last Loop alone behaviour 7 (07b), behaviour 14 and D3. The other rows stand in [`visual-validation-2026-12-28-0345.md`](visual-validation-2026-12-28-0345.md). Since its commit `c7a1f9e4a`, `git diff --stat` lists no file of `apps/` or `packages/` outside Last Loop
- Served at: Last Loop's production build on the walk's answer server, on localhost ports. The seven other sites were not opened in this run
- Run at: 2026-12-28T05:48:26Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `4c9084de5e43d82908ef3dcaf59a44022661c97c`
- Continues: [`visual-validation-2026-12-28-0520.md`](visual-validation-2026-12-28-0520.md)

A first pass on `79f3dd8d1` failed 06a, 06b and behaviour 14. The branch then moved, and every row below was run again on the commit above.

## Test data

The data is in [the 03:45 report](visual-validation-2026-12-28-0345.md) and [the previous one](visual-validation-2026-12-28-0520.md). These lines are added, because the spec gained a sentence in behaviour 6 and « a page title that holds a typed name » in behaviour 14.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Runner, team and edition name in a title | `export const MAXIMUM_TEAM_NAME_LENGTH = 80;` at `apps/last-loop-lepin/domain/registration-limits.core.ts:22`, `export const MAXIMUM_RUNNER_NAME_LENGTH = 120;` at `apps/last-loop-lepin/domain/runner-limits.core.ts:1`. Over 40 letters, a name takes a smaller size | « Marguerite Émilie Évrard Élodie Étienne », « Les Coqs Étourdis Équipe Élan Égaré », « Équipe Marguerite de La Bauche L'Étang », « Ça Marguerite de La Bauche Évian Étang », « François Évrard », « Ça grimpe Équipe Marguerite de La Bauche et de Lépin Écureuils Évian » |
| Long name on the live card and in the timeline | The same bounds, and `export const MAXIMUM_STATION_NAME_LENGTH = 80;` at `apps/last-loop-lepin/domain/registration-limits.core.ts:18` | The first and last names above, « Ça Marguerite de La Bauche Évian Étang de Lépin », « Ça Marguerite de La Évian Étang Écureuils de Lépin Lac », « Ça Marguerite de La Bauche et de Lépin Écrins Évian Étang » |
| The floor of `max` | Behaviour 6, « as the floor of `clamp` or `max` » | `max(40px, 9vw)` and `max(9vw, 40px)` |
| A width before the comparison | Behaviour 6, « in px, rem or em, before or after the comparison » | `22rem>width`, `25em>=width`, `20rem<=width`, `width>24em`, `900px>width>300px`, `600px>=width>=375px`, `300px<width<900px` |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 06a | Result 6 | `check-stylesheet-contents` refuses a fixed size of 20 px or more in a class wherever it is written, markup included, and in a `--text-*` token | Plant the previous classes and tokens, those accepted last time, and `text-[max(9vw,40px)]` | All refused, in a `.tsx`, a `.ts` and a page. The allowed ones pass | PASS |
| 06b | Result 6 | It refuses the same in the style of a page, written bare, in `calc` alone, as the floor of `clamp` or `max`, or in the short form of `font` | Plant the previous styles, the short forms accepted last time, and `max(9vw, 40px)`, each in a `<style>` and in a `style=""` | All refused. `font: 700 16px / 24px serif` and `font: 16px/2rem serif`, small texts, pass | PASS |
| 06c | Result 6 | `check-tailwind-classes-generate` refuses a class that Tailwind reads in a site and whose rule sets a size of letters on one side of a width of 400 px or less, written in px, rem or em, before or after the comparison | Plant the previous 111 classes and 12 allowed ones, then 49 classes under 7 more widths and 3 allowed ones, in a `.tsx`, a `.ts` and a page | 111 of 111 and 49 of 49 refused in each file. None of the 15 allowed ones is named | PASS |
| 06d | Result 6 | The branch itself passes both checks | Run each check on the tree | Exit 0 for both | PASS |
| 06e | Result 6 | Both checks guard each of the eight applications | Plant `max-[400px]:text-sm` in the sources of each application, and `font: 40px serif` in a page of each, in a scratch copy, then remove them | Both checks exit 1 and name the planted file of all eight. In Pragma the class is refused as one that writes no working rule | PASS |
| 06f | Result 6 | A size « in the short form of `font` » is refused when it is also in `calc` or is a floor | Plant `font: 700 calc(40px)/1 serif`, `font: 700 max(40px, 9vw)/1 serif` and `font: italic 700 clamp(30px, 5vw, 60px) serif` | All three accepted, exit 0. The spec lists the forms one by one and does not say whether two combine | UNVERIFIABLE |
| 07b | Result 7, Command (no scroll) | `pnpm screens` finds Last Loop clean | `pnpm screens last-loop-lepin` | `no defect on 146 screens and sheets, 3744 measures`, exit 0 | PASS |
| 14a | Result 14 | The accents of « Boucle 4 validée » stay clear of the line above | Send a punch on the six sizes, and measure the gap between the two lines, column by column, at four times the size | 6.25 px at 320, 8 px at 375, 390 and 412. One line at 667 and 1280. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0540/14a-boucle-validee-320-375.png` and `14a-typed-punch-320.png` | PASS |
| 14b | Result 14 | The accents of « Équipe complète » stay clear of the line above | Open a full team's invitation on the six sizes, same measure | 4.5 px at 320, the only size with two lines. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0540/14b-equipe-complete-320.png` and `14b-typed-team-full-320.png` | PASS |
| 14c | Result 14 | The same, in the title of a runner's page, which holds a typed name | Open the page, live, out and archived, with the six names, on the six sizes | No contact in 80 pairs of lines. Tightest 0.75 px, a « Ç » right above an « É ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0540/14c-runner-name-320-375-412.png` and `14c-typed-runner-320.png` | PASS |
| 14d | Result 14 | The same, in the title of the team, the invitation and the receipt | Open them with the six names, on the six sizes | No contact in 84 pairs of lines. Tightest 1 px, the tail of a « Q » or a « Ç » right above an « É ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0540/14e-tail-over-accent-320-375.png` and `14e-typed-team-320.png` | PASS |
| 14e | Result 14 | The same, in every other title in capitals on two lines that the walk opens | Find them on the 146 screens and sheets, on `79f3dd8d1`, then measure them on this commit | Two more texts. « Politique de confidentialité », 5.25 px at 320 and 5.75 px at 375 and 390. « Mon équipe », 4.25 px | PASS |
| D3 | Seen | « Boucle 4 validée » reads cleanly after a punch | Punch sent, at 320x568 and 375x553 | The accent no longer touches the L. Same pictures as 14a | PASS |
| D4 | Seen | The name of the runner followed on the live page, over 40 letters, reads cleanly on two lines | Open the runner's card of the live page with the names above, on the six sizes | The tail of « Ç » touches the accent of « É » right below, 0.5 px into it, at 320, 375, 390 and 412 depending on the name. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0540/D4-live-card-name-320-375.png` | FAIL |
| D5 | Seen | The long names of the points in the timeline of the live page stay clear of the line above | The same screen and names | 0.5 px at the closest on the low screens, 1.5 px elsewhere, and no contact. No name tried put a « Ç » or a « Q » right above an accent | UNVERIFIABLE |

## Notes

- **D4.** `apps/last-loop-lepin/site/src/components/organisms/RunnerFocusCard.tsx`, a long name at 13 px with `leading-[1.1]`. The other titles have 1.16. It needs a tail right above an accent. Without one, the gap is 1.25 px or more in the names tried.
- **D5.** `apps/last-loop-lepin/site/src/components/organisms/StationTimeline.tsx`, a long name at 11 px with `leading-[1.1]`, and `leading-none` on a low screen. The titles needed 1.16 for a tail above an accent, so a contact is likely here too. That is inferred, not seen.
- The main session said that a later commit changes the texts of D4 and D5. This report does not cover it.
- **06f.** Read as separate forms, the three are outside the sentence of the spec. Read as forms that combine, they are three misses.
- **14e.** The search of the 146 screens ran on `79f3dd8d1` with the walk's usual data. The commits since change the height of lines, and two small spacings, so I inferred that no other title breaks in two, and did not search again.
- The names of 14c, 14d, D4 and D5 were put in the answers of the walk's server, in place of its own. The walk's own longest names hold no accented capital, so `pnpm screens` cannot show this.
- The page check of the typed screenshots printed nothing.

## Verdict: FAIL
