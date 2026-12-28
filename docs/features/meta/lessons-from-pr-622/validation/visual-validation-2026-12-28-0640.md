# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: D4, D5, 06a, 06b, 06d, 06e and 06f, and 07b on the nine applications, because the walk changed. 06c and 14a to 14e stand in [`visual-validation-2026-12-28-0540.md`](visual-validation-2026-12-28-0540.md), and the others in [`visual-validation-2026-12-28-0345.md`](visual-validation-2026-12-28-0345.md). Banana Rush's own rows (01, 02f, 02j) stand in [`visual-validation-2026-12-27-2330.md`](visual-validation-2026-12-27-2330.md), which failed on other applications. Nothing changed in `apps/banana-rush` or `packages/` since `c7a1f9e4a`
- Served at: production builds on the walk's answer server, on localhost ports. Last Loop's live page was also opened at http://localhost:43135/, http://localhost:42409/ and http://localhost:37583/
- Run at: 2026-12-28T06:48:57Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `036657fbf8088ea49d011b1d813ed1ba62ad9cd5`
- Continues: [`visual-validation-2026-12-28-0540.md`](visual-validation-2026-12-28-0540.md)

## Test data

The data is in [the previous report](visual-validation-2026-12-28-0540.md). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Runner and point names that put a « Ç » or a « Q » right above an accent | The bounds of the previous report. Over 40 letters, a name takes a smaller size | « ÇQÇQÇQ ÉÉÉÉÉÉ ÇQÇQÇQ ÉÉÉÉÉÉ ÇQÇQÇQ ÉÉÉÉÉÉ ÇQÇQ », « François Quentin Équipe Élan François Évrard Quentin Écureuils », « Les Coqs Français Équipe Écluse Les Coqs Français Étoile Égarée », « Ça Évian Équipe Ça Évian Équipe Ça Évian Équipe Ça Évian » |
| Point names of 40 letters or less | `const LONGEST_REGULAR_NAME = 40;` in `apps/last-loop-lepin/site/src/lib/name-size.utils.ts` | « ÇQÇQÇQ ÉÉÉÉÉÉ ÇQÇQÇQ ÉÉÉÉÉÉ », « Façade Fées », « Garçon Clés », « Quai Élan », and 14 others in ordinary words |
| A large size inside a function of the short `font` | Behaviour 6, « in `font-size` and in the short form of `font` alike » | `calc`, `max` with the size first or second, and `clamp`, 8 sizes, in a style and in a class |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 06a | Result 6 | `check-stylesheet-contents` refuses a fixed size of 20 px or more in a class wherever it is written, markup included, and in a `--text-*` token | Plant the classes and tokens of the earlier reports, and the 8 new sizes as classes, in a `.tsx`, a `.ts` and a page | All refused. The small and shared sizes pass | PASS |
| 06b | Result 6 | It refuses the same in the style of a page, written bare, in `calc` alone, or as the floor of `clamp` or `max` | Plant the styles of the earlier reports, and the 8 new sizes in `font-size`, each in a `<style>` and in a `style=""` | All refused. The small and shared sizes pass | PASS |
| 06d | Result 6 | The branch itself passes both checks | Run each check on the tree | Exit 0 for both | PASS |
| 06e | Result 6 | Both checks guard each of the nine applications | Plant `max-[400px]:text-sm` in the sources of each application, and `font: 40px serif` in a page of each, in a scratch copy, then remove them | Both checks exit 1 and name the planted file of all nine, Banana Rush included. In Pragma the class is refused as one that writes no working rule | PASS |
| 06f | Result 6 | It reads the size in `calc`, or as the floor of `clamp` or `max`, « in `font-size` and in the short form of `font` alike » | Plant the 3 forms accepted last time, then the 8 new sizes in four spellings of `font`, and in a class | All refused. With 06a and 06b, the new plantings are 210 refused of 210, and 84 allowed forms accepted of 84 | PASS |
| 06g | Result 6 | « A fixed size of 20 px or more » is refused in other units | Plant `font-size: 30pt`, `xx-large`, `calc(1rem + 10px)` and `CALC(40px)` in a page | All four accepted, exit 0. The spec does not say which units or spellings the check reads | UNVERIFIABLE |
| 07b | Result 7, Command (no scroll) | Every application is clean | `pnpm screens <app>` on each | `no defect`, exit 0, nine times: archipel 3168 measures, banana-rush 660, borso-fr 282, borsouvertures 3498, last-loop-lepin 3744, mois-des-darons 6570, pragma 7038, skull-king 1236, talos 2856 | PASS |
| D4 | Seen | The name of the runner followed on the live page, over 40 letters, reads cleanly on two lines | Open the runner's card with nine names on the six sizes, and measure the gap between lines, column by column, at four times the size | No contact in 36 pairs of lines at 13 px, nor in 4 at 18 px on 1280x720. Tightest 0.25 px, a « Ç » right above an « É ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0640/D4-live-card-name.png` and `D4-typed-live-card-375.png` | PASS |
| D5 | Seen | The names over 40 letters of the points in the timeline of the live page stay clear of the line above | The same screen, names and measure | At 1280x720, « Ça Évian Équipe Ça Évian Équipe Ça Évian Équipe Ça Évian » puts the tail of « Ç » on the accent of the « É » below, 0.25 px into it, on both named points. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0640/D5-timeline-names-touch.png` (bottom) and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0640/D5-typed-live-card-1280.png` | FAIL |
| D6 | Seen | The names of 40 letters or less in the same timeline stay clear of the line above | The same measure, with 18 short names | At 320x568, the « Ç » of « Façade » touches the « É » of « Fées », and the same in « Garçon Clés », with 0 px between them. The dense name goes 1 px into the accent at 320, 375 and 390. No contact at 412x720. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0640/D5-timeline-names-touch.png` (top three) and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0640/D6-typed-live-card-320.png` | FAIL |

## Notes

- **D5.** `apps/last-loop-lepin/site/src/components/organisms/StationTimeline.tsx`, the `long` size, 11 px with `leading-capitals`, a line of 12.76 px. In the same text, other pairs of the same letters stay clear, by up to 0.75 px. I infer that the browser places lines on whole pixels, so some lines sit 12 px apart and others 13.
- **D6.** Same file, the `regular` size, in IBM Plex Mono at 11 px with `short:leading-capitals`. The 1.16 was chosen for the titles, in Big Shoulders, and the tails of this font need more. At 412x720 the line is 13.75 px (`leading-tight`), and the tightest gap is 1 px. The branch did not cause it. `main` has `short:leading-none` there, which is tighter by its class. I did not open `main`.
- D5 and D6 both need a « Ç » or a « Q » right above an accent, in a name that breaks there. The picture is enlarged twelve times.
- **D4.** 0.25 px is one pixel of the measure, so this row passes with no margin. The names were tried at a pixel ratio of 4, not at those of real phones.
- **06g.** The previous reports named these forms without a row of their own. The 05:20 report found no site that writes one.
- `text-[2em]` is still accepted in a class. It depends on the text around it, so I did not grade it, as before.
- The names were put in the answers of the walk's server, in place of its own. The walk's own names hold no such pair, so `pnpm screens` cannot show D5 or D6.
- The page check of the typed screenshots printed nothing.

## Verdict: FAIL
