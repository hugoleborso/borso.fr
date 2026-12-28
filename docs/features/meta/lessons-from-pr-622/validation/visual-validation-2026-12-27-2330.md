# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king and talos, each production build served on a localhost port by the walk. Talos also at http://localhost:5180/ through `scripts/dev-server.sh`
- Run at: 2026-12-28T01:10:00Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `b087d57b3`. The branch then gained `a207948fe`, which changes only `check-stylesheet-contents`, its test and documents, and was not read here.

**How sizes were read.** A copy of the walk of `pnpm screens` opened every screen of the nine applications, on the build of `main` (`e3a2d1698`) and on this branch. It read the computed `font-size` of every visible text on the six sizes, with each data and condition of the walk. It compared about 1 190 000 texts at 375 px wide and above, one by one.

## Test data

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Every field, list and alert of the nine applications | The change adds no field and no list. Each `apps/<app>/test/screens/screen-walk.ts` holds the data | usual, extreme and none, under a banner and offline, as the walk declares them |
| Training figures of Borsouvertures | Given by the spec, behaviour 4 | « 10/10 », « +70 », « ×10 » |
| Concert ticket of Pragma, which the walk leaves out | `route: '/'` in `leftOut`, at `apps/pragma/test/screens/screen-walk.ts:429` | One concert at « Le Pop-Up du Label », with a prize, with and without a poster. The API answer was stubbed |
| A defect for the measure to name | Behaviour 7 | Talos's date column put back to `w-14`, then restored |
| A covered control for the live measure | Behaviour 9 | A red band over the field of Talos's sign-in |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result 1 | At 375 px wide and above, no text changes size | Compare every text of `main` and the branch on 375x553, 390x650, 412x720, 667x375 and 1280x720 | Eight applications: no text changed. Borsouvertures: the three training figures go from 36 px to 30.46 px at 667x375. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/01-borsouvertures-667x375-main-then-branch.png` | FAIL |
| 02a | Result 2 | At 320 px wide, a text of 20 px or more is 85.3 % of its size at 375 px, in Skull King | Compare 320x568 with 375x553 on the branch | Ranking scores 24 px to 17.07 px (71 %), invitation code 60 px to 40.96 px (68 %). `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/02-skull-king-ranking.png` | FAIL |
| 02b | Result 2 | The same, in Borsouvertures | The same | « Bon entraînement » 36 px to 25.6 px (71 %), « 0/100 points » 20 px to 18 px (90 %), training figures 36 px to 29.92 px (83 %). `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/02-borsouvertures-summary-375-and-320.png` | FAIL |
| 02c | Result 2 | The same, in Last Loop | The same | « Boucle 4 » of the punch sheet 56 px to 34.13 px (61 %). The + and − of the map stay at 22 px. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/02-last-loop-punch-375-and-320.png` | FAIL |
| 02d | Result 2 | The same, in borso.fr | The same | « Je t'aime maman » 32 px at both widths, « Votre frère qui vous aime » 24 px at both, « Bonne journée bande de crottons » 33.75 px to 32 px (95 %). `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/02-borso-fr-mom-375-and-320.png` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/02-borso-fr-sisters-375-and-320.png` | FAIL |
| 02e | Result 2 | The same, in Talos | The same | 354 texts at 85.3 %. « TALOS » in the sign-in medallion, a text of its SVG, is drawn at 33.6 px on every size | UNVERIFIABLE |
| 02f | Result 2 | The same, in Banana Rush | The same | 112 large texts, all at 85.3 % | PASS |
| 02g | Result 2 | The same, in Archipel | The same | 620 large texts at 85.3 %. The others are the numbers of the drawn board, text read only by a screen reader, and a clock that was already 18 px at 320 on `main` | PASS |
| 02h | Result 2 | The same, in Pragma | The same | 901 large texts at 85.3 %. The others are the lyrics on stage, out of scope, and a page title that a short window already set to 19 px on `main` | PASS |
| 02i | Result 2 | The same, in Mois des darons | The same | 8 963 large texts at 85.3 %. The others read follow the height left or are fitted to their room, both out of scope | PASS |
| 02j | Result 2 | A text under 20 px keeps its size | Compare `main` and the branch at 320x568 | No text under 20 px changed in eight applications. In Mois des darons 25 fitted texts grew by 0.6 to 2 px, by the code the spec leaves out of scope | PASS |
| 03 | Result 3 | The concert ticket of Pragma's public landing keeps every size it had | Open `/` on both builds, with and without a poster, on the six sizes | Every size is the same as `main` in the 12 comparisons. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-2330/03-ticket-date-320x568.png` | PASS |
| 04 | Result 4 | The three figures stay inside their columns on the six sizes, with « 10/10 », « +70 » and « ×10 » | Measure each text and its column | Widest is « 10/10 »: 83.8 px in 88.0 at 320, 100.9 in 106.3 at 375, in 111.3 at 390, in 118.7 at 412, in 296 at 1280, and 85.3 in 89.6 at 667x375. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-2330/04-perfect-summary-667x375.png` | PASS |
| 05 | Result 5 | The dates of Talos's week view (graph, Semaine) hold in their box and stay aligned | Measure the seven dates on the six sizes, usual and extreme data | Text 57.52 px in a box of 57.5 px, and one left edge for all seven on each size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-2330/05-talos-week-320x568.png` | PASS |
| 06 | Result 6 | `check-stylesheet-contents` refuses a fixed size of 20 px or more in a class wherever it is written, markup included, and in a `--text-*` token | Plant 18 forms, one at a time | Refused: `text-[20px]`, `lg:text-[2rem]`, `text-[22.5px]` in a map, `text-[1.25rem]`, `text-[40px]/none`, `[font-size:40px]`, `text-[22px]` in `index.html`, tokens of `40px` and `1.5rem`. Accepted: 19 px, 1.2rem, 12 px. Clean tree: exit 0 | PASS |
| 07a | Result 7 | `pnpm screens` names a text wider than its box | Put `w-14` back in Talos, `pnpm screens talos --only 'graph week'` | `wider than its box: text "sam. 19", 58 px in a box of 56 px`, 7 defects, exit 1 | PASS |
| 07b | Result 7, Invariant (no scroll) | Every application is clean | `pnpm screens <app>` on the nine | `no defect`, exit 0, nine times: archipel 3144 measures, banana-rush 660, borso-fr 282, borsouvertures 3498, last-loop-lepin 3744, mois-des-darons 6570, pragma 7038, skull-king 1236, talos 2856 | PASS |
| 08 | Result 8 | Every browser that measures a page starts through `launchChromium` | Search every launch in the tree | One `chromium.launch`, in `scripts/browser/chromium.setup.ts`. `apps/pragma/browser/band-phone.test-utils.ts` keeps its own, reads stored records and measures no text | PASS |
| 09 | Result 9 | `scripts/browser/screens.ts` prints the shared measure alone | Run it on Talos's sign-in, clean, then with its field covered | Clean: one line a size. Covered: `covered: input "bootstrap-code", 2 of 3 points, by div ""`, once, and no « is partly hidden ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-2330/09-talos-covered/375x553.png` | PASS |
| 10 | Result 10 | A caller that waited for the same walk, on the same committed files, takes its clean result | Start `pnpm screens borso-fr` twice, 2 s apart | Both exit 0 after 38 s and print the same line, `282 measures, 29 s`. `scripts/screens.test.ts` passes, with the cases that must walk again | PASS |
| 11 | Invariant | No unnecessary or long text | Compare the texts of every screen with `main` | The branch adds no sentence to any screen | PASS |
| D1 | Seen | The start page of borso.fr opens in a browser without 3D | Open it with and without WebGL, on both builds | `main` without 3D throws « Cannot set properties of null (setting 'renderer') ». The branch throws nothing, and draws its stars where 3D exists. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-2330/D-home-no3d.png` | PASS |
| D2 | Seen | The winner's crown in Skull King's ranking shows whole | Ranking, finished, three players, at 320x568 | At 320 the avatar covers the left third of the crown. `main` does the same. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-27-2330/D2-crown-main320-branch320-branch375.png` | FAIL |

## Notes

- **01.** The new size is what makes row 04 hold. On `main`, « 10/10 » touched « +70 » at 667x375, and it no longer does. Behaviours 1 and 4 of the spec cannot both be true there. The screen is better, so the sentence of the spec is what looks wrong.
- **02a, 02b, 02c.** Four of these texts already had a smaller step for a narrow screen, and the scale now shrinks that step again. Measured at 320 px, `main` then branch: Skull King's scores 20 then 17.07, its invitation code 48 then 40.96, « Bon entraînement » 30 then 25.6, « Boucle 4 » 40 then 34.13. The steps are `narrow:text-xl` (`RankingTile.tsx:69`), `narrow:text-5xl` (`InviteScreen.tsx:49`), `max-[22rem]:text-3xl` (`DisplayTitle.tsx:15`) and `max-[374px]:type-40` (`SelfPunchBodies.tsx:89`). « 0/100 points » keeps the 18 px it had, from `max-[22rem]:text-lg` (`TrainingGoalMeter.tsx:14`).
- **02b, the training figures.** They follow their column, as row 04 needs, and land at 83 %.
- **02c, the map buttons.** Their 22 px does not come from a class of the site.
- **02d.** The two family pages write their sizes in `em`, in a `<style>` of their own (`family/mom.html:20` and `:38`, `family/les-filles.html:31` and `:101`). The check of row 06 reads classes and tokens, so it does not see them. The large « BORSO.FR » of the start page goes from 56 to 48 px, 85.7 %, which I count as the same share.
- **02e.** The spec does not say whether a word inside a drawing is a text. The medallion fits at 320 px. The board numbers of Archipel raise the same question and were read as drawing.
- **02i.** The 30 most frequent exceptions were read, not every one.
- **06.** The check lets through `text-[2em]`, `text-[clamp(30px,2vw,40px)]` and an inline `fontSize: 40`. None is a fixed size in a class as the spec words it, so the row passes.
- **D2.** The branch did not cause it. The crown is an outline, so the hidden part is easy to see.
- The walk ran without a phone and without touch, because no behaviour of the spec needs one.

## Verdict: FAIL
