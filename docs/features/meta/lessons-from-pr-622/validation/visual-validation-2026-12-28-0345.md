# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king and talos, each production build served on a localhost port by the walk. Banana Rush was walked too, for row 07b alone, because the measure changed
- Run at: 2026-12-28T04:34:20Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `c7a1f9e4a`, compared with `main` at `e3a2d1698`
- Continues: [`visual-validation-2026-12-27-2330.md`](visual-validation-2026-12-27-2330.md)

**How sizes were read.** As in the previous report, a copy of the walk opened every screen of the eight applications on both builds and read the computed `font-size` of every visible text on the six sizes. The sizes of `main` are those the previous run stored, except Archipel's, read again because its walk gained a screen. About 1 130 000 texts were compared one by one at 375 px wide and above. A second pass measured the crown, the points, the dates and the file fields.

## Test data

The data is in [the previous report](visual-validation-2026-12-27-2330.md). These lines are added for what the spec gained.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Points of a round, Skull King | `export const MAXIMUM_BONUS_COUNT: BonusCounts = {` at `apps/skull-king/domain/scoring.core.ts:23`, and the scoring rules below it | « +570 », the most a round gives, and « −120 », the least, written in every cell, beside the walk's own points |
| Players of a table | `seats: 8` in the walk's tables, `apps/skull-king/test/screens/screen-walk.ts` | 3 and 8 |
| Birth date | A calendar date, always ten characters | « 12/04/1992 » and the empty « jj/mm/aaaa » |
| Rush offer | `const MOST_LARGE_KINDS_A_SIDE = 2;` in `RushOfferBar.tsx` | The walk's new offer of three kinds |
| A size the check must refuse | Behaviour 6 | About 150 forms, planted one at a time in a scratch repository |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result 1 | At 375 px wide and above, no text changes size, except the training figures on a phone on its side, the invitation code of Skull King and a rush offer of three kinds or more | Compare every text of `main` and the branch on 375x553, 390x650, 412x720, 667x375 and 1280x720 | Only the three exceptions changed. Figures 36 to 30.46 px, at 667x375 alone. Code 60 to 58.35 px, at 375 alone. Offer 26 to 24.64 px, at 1280x720 alone. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/01-archipel-offer-320-375-667.png` | PASS |
| 02a | Result 2 | At 320 px wide, a text of 20 px or more is 85.3 % of its size at 375 px, in Skull King | Compare 320x568 with 375x553 on the branch | 1 120 large texts at 85.3 %, ranking scores included. The only other is the invitation code, a stated exception, 58.35 to 47.01 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/02-skull-king-invite.png` | PASS |
| 02b | Result 2 | The same, in Borsouvertures | The same | 1 304 large texts at 85.3 %, « Bon entraînement » and « 0/100 points » included. The only others are the training figures, a stated exception, 36 to 29.92 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/02-last-loop-borsouvertures-borso-fr.png` | PASS |
| 02c | Result 2 | The same, in Last Loop | The same | 1 936 large texts at 85.3 %, « Boucle 4 » of the punch ticket included. The only others are the + and − of the map, out of scope. The confirmation after a punch is in the picture of 02b | PASS |
| 02d | Result 2 | The same, in borso.fr | The same | 186 large texts at 85.3 %, both family pages included. The title of the start page goes from 56 to 48 px, 85.7 %, 0.2 px from the exact share. Same picture as 02b | PASS |
| 02e | Result 2 | The same, in Talos | The same | 354 large texts at 85.3 %. The only other is « TALOS » in its medallion, now out of scope | PASS |
| 02g | Result 2 | The same, in Archipel | The same | 628 large texts at 85.3 %. The others are the numbers of the board, out of scope, a text only a screen reader reads, and the offer of three kinds, a stated exception | PASS |
| 02h | Result 2 | The same, in Pragma | The same | 912 large texts at 85.3 %, the catalogue title included. The only others are the lyrics on stage, out of scope. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/02-pragma-catalog.png` | PASS |
| 02i | Result 2 | The same, in Mois des darons | The same | 8 963 large texts at 85.3 %. The others read follow the height left or are fitted to their room, both out of scope | PASS |
| 02k | Result 2 | A small text this change made a share is within 1 px of its size on `main` at 320 px, but for the points of a round, 16 px down to 14 with eight players | Compare `main` and the branch at 320x568 | Talos 13 to 12.8, Last Loop 13 to 13.65, Archipel 14 to 14.22, Skull King's pirate parts and the bar of Mois des darons unchanged at 11. Points of a round 16 to 14.16 | PASS |
| 06a | Result 6 | The check refuses a fixed size of 20 px or more in a class wherever it is written, markup included, and in a `--text-*` token | Plant 11 classes, each in a `.tsx`, a `.ts` and a page, and 3 tokens | All refused. 19 px, 1.2rem, `type-26` and `text-2xl` are accepted. On the branch itself, exit 0 | PASS |
| 06b | Result 6 | It refuses the same in the style of a page | Plant 9 styles, each in a `<style>` and in a `style=""` | Refused: 40px, 3em, 1.25rem, a `clamp` with a large floor, `!important`. Accepted: `font: 700 40px/1 serif`, `font-size: calc(40px)` and `font-size: max(40px, 9vw)`, exit 0 each time | FAIL |
| 06c | Result 6 | It refuses any size of letters, large or small, under `narrow:` or `max-[…]:` at a phone's width, alone or before other variants | Plant 6 sizes under each of 11 variants, and 14 other spellings | Refused under `narrow:` and `max-[…]:` from 340.5 to 374 px and from 22 to 24 rem or em, in all 14 spellings. Accepted under `max-[400px]:`, `max-[412px]:` and `max-[30rem]:`, all 6 sizes, exit 0 | FAIL |
| 07a | Result 7 | `pnpm screens` names a text wider than its box, or than the row that holds that box | Put `text-base` back on the points of a round, then `w-14` back in Talos's week, and walk each | `wider than its box: text "+470", 41 px in a box of 37 px`, then `text "sam. 19", 58 px in a box of 56 px`, exit 1 both times. Both files were restored | PASS |
| 07b | Result 7, Command (no scroll) | Every application is clean | `pnpm screens <app>` on the nine | `no defect`, exit 0, nine times: archipel 3168 measures, banana-rush 660, borso-fr 282, borsouvertures 3498, last-loop-lepin 3744, mois-des-darons 6570, pragma 7038, skull-king 1236, talos 2856 | PASS |
| 11 | Result 11 | The winner's crown in Skull King's ranking shows whole on every size | Read what is on top at 100 points of the crown on the six sizes, with 3 and 8 players, then look | Nothing covers it but at its rounded corners, where nothing is drawn, and it stays inside its tile. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/11-crown-zoom.png` | PASS |
| D2 | Seen | The same defect, as the previous report filed it | Ranking, finished, three players, at 320x568 | The avatar no longer covers the crown. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/11-live-ranking-320x568.png` | PASS |
| 12 | Result 12 | The points of each round in Skull King's table stay inside their cell on every size | Measure each cell of the table on the six sizes, with its own points, « +570 » and « −120 » | 2 528 cell measures a size, none past its cell. Tightest at 320, 36.58 px in 37.25. At 375, 41.38 in 44.13. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/12-points-320-375.png` | PASS |
| 13a | Result 13 | In Last Loop, a birth date (Mes infos) stays inside its field on every size | Measure every birth date on the six sizes, filled and empty | 84.05 px of text. Tightest at 320, in a field of 137 px, 9.95 px before the calendar icon. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/13-live-my-details-en-320x568.png` | PASS |
| 13b | Result 13 | « Choisir un fichier » (Configuration, Nouvelle édition) stays inside its field on every size | Measure the button and its field on the six sizes | At least 11.59 px inside on each side, 10 px above and 12 px below. At 320 it takes three lines, 70 px in a field of 94. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0345/13-live-new-edition-320x568.png` | PASS |
| D3 | Seen | In Last Loop, « Boucle 4 validée » reads cleanly after a punch | Punch sent, at 320x568 and 375x553, on both builds | The accent of « VALIDÉE » runs into the L of « BOUCLE » above it, at both widths. `main` does the same. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0345/D3-accent-main-then-branch-320-375.png` | FAIL |

## Notes

- **06b.** No page of the nine sites writes a size in one of these three ways today, so nothing on a screen is wrong. The sentence of the spec has no exception for them, and it lists its exceptions for the other half of the check. `calc(40px)` is refused in a class and accepted in a page. `max(40px, 9vw)` is the weakest of the three, since it is a floor and not one fixed size, but the check refuses the same floor written with `clamp`.
- **06c.** The pattern reads a width in pixels only when it starts with 3, and in rem or em only when it starts with 2. 412 px is the width of a phone in `SCREENS`. No site writes `max-[400px]:` or `max-[412px]:` before a size today. If the spec means a phone narrower than 375 px, its words « at a phone's width » are what to correct.
- **D3.** Top of the picture is `main`, bottom is the branch, 320 px on the left and 375 px on the right. The branch did not cause it. The two lines are set 0.92 of the letter height apart (`leading-[0.92]`), too tight for an accented capital. The previous report had this screen in a picture and did not name it.
- **13a.** In the same form at 320 px, two typed values are longer than their fields, « Charles Babbage » and « +33 6 55 66 77 88 ». They are text inputs, which show the rest when the cursor moves, and they are the same on `main`, so I did not grade them.
- **02i.** As before, the most frequent exceptions were read, not every one.
- The walk ran without a phone and without touch, because no behaviour of the spec needs one. The live pictures of rows D2, 13a and 13b were taken by hand with `agent-browser` on the walk's answers, and its page check printed nothing.

## Verdict: FAIL
