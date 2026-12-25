# Visual validation — pragma stays in place on a phone, calls less and goes back where it should

- Continues: [`visual-validation-2026-12-24-0222.md`](visual-validation-2026-12-24-0222.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-24T05:37:27Z
- Tooling: agent-browser 0.45.1

How it was run:

- Only behaviour 7 and D12 to D15 of the earlier report were checked. D16 is a defect seen on the way.
- Scripts drove the browser of agent-browser over CDP. Failures were injected in the browser: a 500 on every read but the sign-in, and a 422 on a new task for a refusal. Saved copies were aged by one hour first.
- `apps/pragma/site/src` in the main checkout, which the dev server serves, was identical to the branch at `713d9794c` before and after the run.
- Two other validators may have used the same database, so some tasks and setlists on the screenshots are not from this run.
- Rows added for the check, all deleted since: seven practices, fourteen setlists, three songs, one composition, one transition note and six takes (written in the database, with no audio).

## Test data

No earlier report of this feature holds this section, so it covers the screens of the rows checked here.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Setlist name | 120, `apps/pragma/domain/input-limits.core.ts` | The 91 letters of the earlier D12, 118 letters in words, 120 W, one 120-letter word, a web address followed by « ⚽ », and `VV Two` |
| Song title | 256, same file | 255 letters in words, 256 W, `VV Next` |
| Artist | 256, same file | The two long titles again |
| Note of a setlist entry | 2048, same file | None, 55 letters, 1400 letters |
| Transition note | 4096, same file | None, 53 letters |
| Capo | 0 to 11, same file | None, 11 |
| Takes of the song | No limit looked for | 0, 6 |
| Sentence at the top | | None, a failed read, a failed read with a refused change |
| Size and language | | 320 to 1920 px wide, 550 to 960 px high in steps of 20 at 320 and 375 px, phones held sideways, English and French |

Insets of a phone with a notch, and a refused change opened in detail, were not tried.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 14 | Behaviour 7 | The practice screen shows the title of the current song under its header at every width | Boxes of the header and the title at 11 sizes from 320 × 568 to 1920 × 1080, seven practices, both languages. Then three songs in a row with "Next song" at 8 sizes, and with one and two sentences at the top | The title starts 8 px or more under the header each time, and no header covers it. A title of 256 W runs on under the buttons at 320 × 568 and 812 × 375, where the page scrolls to it `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-practice-320.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-practice-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-practice-812.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-practice-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-longest-title-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-practice-375-failed-read.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/07-practice-typed-375.png` | PASS |
| D12 | Seen | On the practice screen, the line "Next: …" is readable when the setlist name takes three lines | Same name and sizes as the earlier report: 320 × 568, and 550 to 960 px high at 320 and 375 px | At 320 × 568 the line ends at 419 px in English and 439 px in French, and the buttons start at 460 px. Clear at every height tried `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/D12-next-line-320-en.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/D12-next-line-320-fr.png` | PASS |
| D13 | Seen | A page that fits the screen does not start to scroll when the sentence of behaviour 8 shows | Height of 31 addresses against the screen, in French, at 375 × 667, 375 × 812 and 1280 × 720, with no sentence, a failed read, then a failed read and a refusal. Then a wheel | Fixed at 375 × 812 with a failed read, except 5 px on `/app`. Still scrolls with nothing more to see: `/` by 25 px at 1280 × 720, and a concert by 32 px at 375 × 667 `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D13-landing-1280x720-scrolled.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D13-concert-375x667.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D13-concert-375x667-scrolled.png` | FAIL |
| D14 | Seen | Nothing passes the right edge of a setlist at 320 px in French | `/setlists/<id>`, a risky transition with no note, 320 to 375 px, both languages | "Transition risquée / Noter cette transition" ends at 296 px, on two lines. No element passes the edge and the page does not slide `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/D14-setlist-320-fr.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/D14-setlist-320-en.png` | PASS |
| D15 | Seen | The calendar button of `/sessions/slots` is whole at 320 px in French | `/sessions/slots`, 320 to 375 px, both languages, then as an iPhone and as an Android phone | "S’abonner au calendrier du groupe" ends at 304 px, whole on two lines `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/D15-slots-320-fr.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-24-0506/D15-slots-320-en.png` | PASS |
| D16 | Seen | On the practice screen, the line "Next: …" can be read in every state, once the page is scrolled to its end | The sizes and data above, page scrolled to its end, position of the line against the buttons | The line stays under the buttons or in their fade: with two sentences at 375 × 667, with a failed read at 320 × 568, and on every phone held sideways even with a short name `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D16-next-line-375-two-sentences.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D16-next-line-320-failed-read.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D16-next-line-812-scrolled-to-end.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D16-next-line-320-notes.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pensive-gates-gch1fz/docs/features/pragma/december-quality-pass/validation/visual-validation-2026-12-24-0506/D16-next-line-375-longest-title-scrolled-to-end.png` | FAIL |

## Notes

- D13, what is fixed: the page no longer grows by the height of the sentence. On the practice, one or two sentences make no page scroll at 375 × 667, 375 × 812 or 1280 × 720.
- D13, what is left, with a failed read alone:
  - `/` at 1280 × 720 scrolls by 25 px. The ticket keeps its height, and the scroll slides the logo under the sentence.
  - A concert, on its Setlist tab, at 375 × 667 scrolls by 32 px. The three songs already show whole above the buttons.
  - `/app` scrolls by 5 px at 375 × 812 and by 8 px at 1280 × 720. The next session held the 120-letter setlist name of this run.
  - `/setlists/:id/order` (39 px), `/instruments` (43 px), `/improvements` (15 px) and `/tasks` (7 px) also start to scroll at 375 × 667. Each is one list of the same elements, which the project rule lets scroll, so they do not count in the verdict.
- D13, with a refusal on top of the failed read, more pages start to scroll: `/band` (60 px), `/members` (43 px), `/account` (73 px), `/catalog/add` (45 px) and a practice (3 px) at 375 × 667, and the gear (38 px), `/account` (20 px), the order (14 px), `/instruments` (6 px) and a concert (3 px) at 1280 × 720. `/` reaches 101 px there. On `/tasks` part of the growth is the refused task itself.
- D16, measured as the bottom of the line against the top of the buttons, page scrolled to its end:
  - 375 × 667, failed read and refusal: 574 against 559, no scroll.
  - 320 × 568, failed read: 476 against 460, no scroll.
  - 320 × 568 in French, a note, a transition note and takes, no sentence: 469 against 460, no scroll.
  - 812 × 375, 844 × 390, 667 × 375 and 932 × 430, no sentence, even with the setlist `VV Two`: 12 px under the buttons at the end of the scroll.
  - 375 × 667, a next song of 255 letters by an artist as long: the last line is 20 px under the buttons at the end of the scroll.
  - 120 W as the setlist name: 20 px under the buttons at 320 × 568.
- D16 is the line of D12 in other states. Whether the earlier run could have shown it sideways was not checked.

## Verdict: FAIL
