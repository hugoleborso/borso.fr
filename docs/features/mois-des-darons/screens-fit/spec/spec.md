# Every screen of Mois des darons fits

## Goal

The members see the whole screen at once, on a phone and on a computer, before the challenge starts on 1 January. The rule is the product invariants of `docs/standards/05-frontend-architecture.md`. A check of every screen on 2026-12-24 found the screens below that break it. Nothing a member reads or does disappears.

Sizes are 375 by 667 and 1280 by 720, in French, the only language of the application. "Scrolls" means the page or the sheet is taller than the room it has.

## Behaviour

1. On a computer, `Classement` on `Jours` fits with the seeded month, during and after January. Measured before: 758 px in 720.
2. Sign-up and sign-in fit on a phone with every error they can show, two field errors at once included. The button stays whole. Measured before: up to 718 px in 667. The poster gives the room and keeps its title, its dates and its icons.
3. `Ton objectif` after a sign-up fits, offline message included. Measured before: 694 and 730 px in 667.
4. The authorisation screens fit, an expired request included. Measured before: 682 px in 667.
5. While the install invitation shows on an iPhone, no screen that fits without it scrolls, and it covers nothing. On `Jours` the successes of the chosen day stay readable. Measured before: 732 px in 667.
6. Refusing a success with a photo fits on a computer, with an empty reason and with a failed network. Measured before: 607 px in 570.
7. Declaring with a photo fits on a phone when the network fails and when the task has a title of 80 characters. `C'est fait` and `Réessayer` stay whole. Measured before: 729 px in 667.
8. The points won and the photo sheet fit with a title of 80 characters, at both sizes. Measured before: 780 px in 720 and 504 in 481.
9. A long task description shows its first lines in the sheet and opens whole in a text viewer on a tap, whatever its length and its line breaks. A short one shows whole and offers nothing to open. The vote and its form stay in view. Measured before: 613 px in 481 at 500 characters.
10. A long refusal reason in `Fil` shows its first lines and opens whole on a tap.
11. An assistant name of 200 characters takes two lines at most, in the list and in the disconnect sheet. The whole name stays readable to a screen reader.
12. In `Jours` on a phone, a day total of four or five digits is whole and stays in its cell.
13. In `Course`, a pseudo of 16 capital letters is never cut without a sign that it is, and is never written under 11 px.
14. Every screen and sheet also fits in Safari on the smallest supported phone, with the address bar and the toolbar shown. The operator asked for it on 2026-12-24. The room taken for that window is 375 × 540 px. It is an assumption, because no iPhone runs here and no source found gives the exact height. Nothing scrolls but the marked lists, every button stays reachable at 44 px, no text goes under 11 px, and nothing visible at 375 × 667 disappears. Decoration, spacing and the size of the titles shrink together with the room that is left. Behaviours 1 to 13 stay true at their own sizes. Measured before at 375 × 550: a sign-up with a field error scrolls by 21 px.

## Out of scope

- A phone held sideways and a 320 px wide phone. `docs/features/meta/screens-fit-safari/spec/spec.md` covers them.
- The scrolling lists: tasks, the picker of `C'est fait`, `Fil`, the team, the ranking, the records and the goals.
