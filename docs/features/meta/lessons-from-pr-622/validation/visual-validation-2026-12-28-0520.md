# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: last-loop-lepin, its production build served on localhost ports by the walk and by its answer server (http://localhost:38931/ and http://localhost:34625/e/ABCD)
- Run at: 2026-12-28T04:46:39Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `264cd346d`
- Continues: [`visual-validation-2026-12-28-0345.md`](visual-validation-2026-12-28-0345.md)

Only behaviours 6 and 14, behaviour 7 for Last Loop, and rows 06b, 06c and D3 were checked. The other rows stand in the previous report.

## Test data

The data is in [the previous report](visual-validation-2026-12-28-0345.md). These lines are added.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| « Équipe complète » | Behaviour 14, new in the spec | The walk's screen « join, full », usual, longest and no data |
| A size the check must refuse | Behaviour 6, whose sentence on a narrow phone was rewritten with a limit of 400 px | The previous forms, plus other ways to write the short form `font`, `max()` in a class, and a width condition written number first. The last three go past the previous data, and they are what fails |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 06a | Result 6 | `check-stylesheet-contents` refuses a fixed size of 20 px or more in a class wherever it is written, markup included, and in a `--text-*` token | Plant the 11 classes of the previous run, each in a `.tsx`, a `.ts` and a page, and 3 tokens. Then two more classes | The 11 classes and 3 tokens are refused, and the 5 allowed classes and the 19 px token pass. Accepted, exit 0: `text-[max(40px,9vw)]` and `[font:700_40px_serif]`, in a `.tsx` and in a page | FAIL |
| 06b | Result 6 | It refuses the same in the style of a page | Plant the 9 styles of the previous run, each in a `<style>` and in a `style=""`. Then other short forms | The three forms the previous report named are now refused, and so are the other six. Accepted, exit 0: `font: 40px serif`, `font: 2rem/1.2 sans-serif` and `font:700 40px/1 serif`, in both places | FAIL |
| 06c | Result 6 | `check-tailwind-classes-generate` refuses a class that Tailwind reads in a site and whose rule sets a size of letters, large or small, on one side of a width of 400 px or less | Plant 111 classes (7 sizes under 13 variants, and 20 other spellings) and 12 allowed ones, in a `.tsx`, a `.ts` and a page | 109 of 111 refused in each file, `max-[400px]:` included. The 12 allowed pass, `max-[401px]:`, `max-[412px]:` and `max-[30rem]:` included. Accepted: `[@media(400px>=width)]:text-sm` and `[@media(375px>width)]:text-sm` | FAIL |
| 06d | Result 6 | The branch itself passes both checks | Run each check on the tree | Exit 0 for both | PASS |
| 07b | Result 7, Command (no scroll) | `pnpm screens` finds Last Loop clean | `pnpm screens last-loop-lepin` | `no defect on 146 screens and sheets, 3744 measures`, exit 0 | PASS |
| 14a | Result 14 | In Last Loop, the accents of « Boucle 4 validée » stay clear of the line above | Send a punch on the six sizes, usual and longest data, and read the pixels at four times the size | An empty band separates the accent from the line above, 2.75 px at 320 and 2.25 px at 375, 390 and 412. One line at 667 and 1280. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0520/14-boucle-validee-320-375.png` and `14-typed-punch-320.png` | PASS |
| 14b | Result 14 | The accents of « Équipe complète » stay clear of the line above | Open a full team's invitation on the six sizes, and read the pixels at four times the size | Two lines at 320 alone. The accent of « COMPLÈTE » starts 2.5 px under the letters above, and the tail of the Q ends 2.75 px over the O below. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0520/14-equipe-complete-320-375-412.png` and `14-typed-team-full-320.png` | PASS |
| D3 | Seen | « Boucle 4 validée » reads cleanly after a punch | Punch sent, at 320x568 and 375x553 | The accent no longer touches the L. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0520/14-live-runner-punch-sent-usual-320x568.png` | PASS |

## Notes

No site writes any of the accepted forms below today, by a search of the `.html`, `.css`, `.ts` and `.tsx` files of the nine sites. So no screen is wrong. The three FAIL rows are about what the checks would let in later.

- **06a.** In a class, the pattern of `scripts/check-stylesheet-contents.sh` reads `max(` after `[font-size:` but not after `text-[`, and it has no case for `[font:`. `[font:700_40px_serif]` is a plain fixed size. `max(40px,9vw)` is a floor, the same kind the check refuses when it is written with `clamp`, or in a page.
- **06b.** The pattern for the short form is `font: [^;"}]* ` before the size. It needs a space after the colon, and a word before the size. `font: 40px serif` has no such word, and `font:700 40px/1 serif` has no such space. Also accepted, and rarer: `calc`, `max` and `clamp` inside the short form, `calc(1rem + 10px)`, `30pt`, `xx-large`, and `CALC(40px)` in capitals.
- **06c.** Tailwind writes `@media (400px>=width)` for the first class, a working rule. The pattern `MEDIA_WIDTH` of `scripts/check-tailwind-classes-generate.ts` reads a width only when the word `width` comes before the number. The two bounds the previous report found open, `max-[412px]:` and `max-[30rem]:`, are now outside the sentence of the spec.
- `text-[2em]` is accepted in a class and I did not grade it, because its size depends on the text around it.
- The first typed pass opened in English, so I took it again after switching the site to French. The page check of the typed screenshots printed nothing.

## Verdict: FAIL
