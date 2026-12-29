# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: on Last Loop, D3 to D8, 01, 02c, 07b and 14a to 14e. On Borsouvertures, 07b, because a step of its walk changed. 06d on the tree. The other rows stand in the earlier reports, [`visual-validation-2026-12-28-0640.md`](visual-validation-2026-12-28-0640.md) and those it names. Since its commit `036657fbf`, `git diff --stat` lists only three files of Last Loop's site and one step of Borsouvertures's walk, under `apps/` and `packages/`
- Served at: Last Loop's production build on the walk's answer server, on localhost ports, such as http://localhost:35891/ (live), http://localhost:35387/equipe (team) and http://localhost:44415/e/ABCD (invitation)
- Run at: 2026-12-28T07:38:44Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `be81236dc7d1cd0cacf7ad6ad64d72c640649ed9`
- Continues: [`visual-validation-2026-12-28-0640.md`](visual-validation-2026-12-28-0640.md)

## Test data

The data is in [the previous report](visual-validation-2026-12-28-0640.md) and [the one before](visual-validation-2026-12-28-0540.md). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Runner names in the team roster | `export const MAXIMUM_RUNNER_NAME_LENGTH = 120;` at `apps/last-loop-lepin/domain/runner-limits.core.ts:1`. Over 40 letters, a name takes 11 px | The names over 40 letters of the previous reports, « Ça Marguerite de La Bauche Évian Étang de Lépin » among them |
| Pixel ratio of the screen | None | 1, 2 and 3, beside the 4 of the previous reports, for the live card and the roster |
| Language | The two files of `apps/last-loop-lepin/site/src/i18n` | English, for the runners list. The walk opens French |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D5 | Seen | The names over 40 letters of the points in the timeline of the live page stay clear of the line above | Open the runner's card with eight long names on the six sizes, and measure the gap between lines, column by column, at four times the size. Then five of them at pixel ratios 1, 2 and 3 | No contact. Tightest 1.75 px at ratio 4, at 1280x720. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/D5-timeline-names.png` and `D5-typed-live-card-1280.png` | PASS |
| D6 | Seen | The names of 40 letters or less in the same timeline stay clear of the line above | The same, with 18 short names, then four of them at ratios 1, 2 and 3 | No contact. Tightest 1 px, at 320x568, with « Façade Fées », « Garçon Clés » and the dense name. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/D6-timeline-short-names.png` and `D6-typed-live-card-320.png` | PASS |
| D4 | Seen | The name of the runner followed on the live page, over 40 letters, reads cleanly on two lines | The same screen, with the names of D5 | No contact. Tightest 2.25 px at 13 px of size, 2.5 px at 18 px on 1280x720. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/D4-live-card-name.png` and `D4-typed-live-card-375.png` | PASS |
| D3 | Seen | « Boucle 4 validée » reads cleanly after a punch | Punch sent, at 320x568 and 375x553 | The accent is clear of the L. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/14ab-two-line-titles.png` | PASS |
| 14a | Result 14 | The accents of « Boucle 4 validée » stay clear of the line above | Send a punch on the six sizes, same measure | 9.25 px at 320, 11 px at 375, 390 and 412. One line on the two others. Same picture as D3, and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/14a-typed-punch-320.png` | PASS |
| 14b | Result 14 | The accents of « Équipe complète » stay clear of the line above | Open a full team's invitation on the six sizes, same measure | 6.5 px at 320, the only size with two lines. Same picture as D3. The typed shot is in English, on one line, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/14b-typed-team-full-320.png` | PASS |
| 14c | Result 14 | The same, in the title of a runner's page, which holds a typed name | Open the page, live, out and archived, with seven names, on the six sizes | No contact in 92 pairs of lines. Tightest 2 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/14c-typed-runner-320.png` | PASS |
| 14d | Result 14 | The same, in the title of the team, the invitation and the receipt | Open them with seven names, on the six sizes | No contact in 70 pairs of lines. Tightest 2 px, and 1.75 px with the long names of D5. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/14d-typed-team-320.png` | PASS |
| 14e | Result 14 | The same, in the other titles in capitals on two lines that the walk opens | Measure again the two that the 05:40 report found on the 146 screens | « Politique de confidentialité », 7.25 px at 320, 7.75 px at 375 and 390. « Mon équipe », 4.25 px | PASS |
| 01 | Result 1 | At 375 px wide and above, no text changes size | Compare every text of Last Loop on `main` and the branch, on 375x553, 390x650, 412x720, 667x375 and 1280x720 | None of the texts compared changed, 132 812 measures and those of the team pages, matched apart. The roster is 13 or 11 px on a low phone and its count strip 12 px, as on `main`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/01-typed-roster-375.png` | PASS |
| 02c | Result 2 | At 320 px wide, a text of 20 px or more is 85.3 % of its size at 375 px, and a text under 20 px keeps its size unless its class makes it a share | Compare 320x568 with 375x553 on the branch, then with `main` | 1 936 large texts at 85.3 %. The only others are the + and − of the map, out of scope. The one small text that changes is the button of 13 px on `main`, 13.65 px here. The count strip stays at 12 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0730/02-roster-320-375-667.png` | PASS |
| 07b | Result 7, Command (no scroll) | Last Loop and Borsouvertures are clean | `pnpm screens` on each | `no defect on 146 screens and sheets, 3744 measures` and `no defect on 181 screens and sheets, 3498 measures`, exit 0 both times | PASS |
| 06d | Result 6 | The branch itself passes both checks | Run `check-stylesheet-contents` and `check-tailwind-classes-generate` on the tree | Exit 0 for both | PASS |
| D7 | Seen | The names over 40 letters in the team roster stay clear of the line above | Open a full team with five names on the six sizes, at pixel ratios 1 to 4, same measure | At ratio 2, the tail of the « Ç » of « Ça Marguerite de La Bauche » touches the accent of « Évian » below, with 0 px between them, at 375x553 and 412x720. `main` does the same. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0730/D7-roster-names-touch.png` | FAIL |
| D8 | Seen | In English, the rank « ex aequo » of the live runners list stays clear of the runner's avatar | Open Live, Runners, in both languages on the six sizes, with the walk's usual data, and compare the text's right edge with the avatar's left | The « o » runs 2.02 px over the avatar at 320, 375, 390 and 667 wide. 3.98 px clear at 412 and 1280. French, « ex æquo », is clear by 5.19 px or more. `main` does the same. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0730/D8-ex-aequo-over-avatar.png` | FAIL |

## Notes

- **D7.** `apps/last-loop-lepin/site/src/components/organisms/TeamRoster.tsx`, a name over 40 letters, 11 px in Instrument Sans with `leading-tight`, a line of 13.75 px. This change removed `leading-[1.1]` there, and the line has the same height on `main`, so the branch did not cause it. The gap is 0.25 px at ratio 4, 0.33 px at ratio 3 and 1 px at ratio 1, so only ratio 2 shows a contact. It needs a « Ç » right above an accent. These names are not in capitals, so behaviour 14 does not cover them.
- **D8.** `apps/last-loop-lepin/site/src/components/organisms/RunnerList.tsx:153`, a column `w-7`, 28 px, for a word of 36 px. The branch did not cause it. It shows with ordinary data, for each tied runner. `pnpm screens` does not see it, because it opens the French site. `RelayRanking.tsx:82` and `ArchivedEditionCard.tsx:80` have the same column and I did not open them in English.
- **01 and 02c.** `main` is the measure the 23:30 report took and the 03:45 report used again. « Le serveur ne répond pas » and « Coureur introuvable » were not matched in 11 measures, because one side was still loading.
- **14e.** I did not search the 146 screens again. The change moves the height of lines and not their width, so I inferred that no other title breaks in two.
- At 320x568, with four names of the longest length, the taller title pushes the count strip of the roster partly under the bottom bar. The page scrolls at that size, as `SCREENS` allows, and I scrolled until the strip showed whole.
- The names of the D and 14 rows were put in the answers of the walk's server, in place of its own.
- The page check of the typed screenshots printed nothing.

## Verdict: FAIL
