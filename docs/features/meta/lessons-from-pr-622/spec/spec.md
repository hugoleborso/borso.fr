# Large text is a share of the screen, in the nine applications

## Who it is for

Whoever opens an application on a screen narrower than 375 px, where a line of large text could leave its box. The next maintainer inherits one scale, one lint, and a text that never leaves its box.

## Behaviours

1. A text of 20 px or more is `min(<its size>, <px / 375> of the screen's width)`. At 375 px wide and above, no text changes size, except texts that follow their room: those of behaviour 15, the invitation code of Skull King, 58 px in place of 60 at 375, and an offer of three kinds of cards or more in Archipel's rush.
2. At 320 px wide, a text of 20 px or more is 85.3 % of its size at 375 px, in each application, with no second size for a narrow phone. The texts of behaviour 1 that follow their room are not concerned. A text under 20 px keeps its size, unless its own class makes it a share of the screen or of its box, as a one-line text in a tight box does. Each one this change made a share is within 1 px of its size on `main` at 320 px, but for the points of behaviour 12, 16 px down to 14 with eight players.
3. The concert ticket of Pragma's public landing keeps every size it had (operator, 2026-12-26).
4. The three figures at the end of a training session of Borsouvertures stay inside their columns on the six sizes of `SCREENS`, with « 10/10 », « +70 » and « ×10 ».
5. The dates of Talos's week view (graph, Semaine) hold in their box and stay aligned.
6. `check-stylesheet-contents` refuses a fixed size of 20 px or more in a site, in a class wherever it is written, markup included, in the style of a page, and in a `--text-*` token. It reads a size in px, rem or em, written bare, in `calc` alone, or as the floor of `clamp` or `max`, in `font-size` and in the short form of `font` alike. `check-tailwind-classes-generate` refuses a class that Tailwind reads in a site and whose rule, as Tailwind writes it, sets a size of letters, large or small, on one side of a width of 400 px or less, since either side leaves the narrow phone a size of its own. It reads a width written as a number in px, rem or em, before or after the comparison.
7. `pnpm screens` names a text wider than its box, or than the row that holds that box, and every application is clean.
8. Every browser that measures a page starts through `launchChromium`.
9. `scripts/browser/screens.ts` prints the shared measure alone.
10. A caller of `scripts/screens.sh` that waited for the same walk, on the same committed files, takes its clean result.
11. The winner's crown in Skull King's ranking shows whole on every size.
12. The points of each round in Skull King's table stay inside their cell on every size.
13. In Last Loop, a birth date (Mes infos) and « Choisir un fichier » (Configuration, Nouvelle édition) stay inside their field on every size.
14. In Last Loop, the accents of a title, a typed name or an error on two lines stay clear of the line above, in capitals or not, as in « Boucle 4 validée » and « Équipe complète ». A rank stays clear of what follows it, « ex aequo » included.

15. A text of 17 px or more never leaves its box by more than 1 px, nor any box around it up to the first that cuts or scrolls: `keepLargeTextInItsBox`, which each `main.tsx` calls, measures it and shrinks the one that sticks out, down to half of its size, and gives the size back when there is room. It measures again when the page around the text, its font, the look or the box changes. It looks at the width alone, and a shrunk text that holds no other element keeps the height of its line, unless that height is `normal`. A text placed apart (`absolute`, `fixed`) is held by its own box alone. It leaves alone a tilted text, and one that scrolls sideways, ends in dots, is hidden for the eye or has a size the code computes. `check-stylesheet-contents` refuses an application that never calls it.

## Out of scope

- The pages of borso.fr written in HTML, which have no `main.tsx`. Their large texts follow the screen.

- The code by which Archipel, Mois des darons, Last Loop and Talos fit a text in its room. It handles names of any length, which a scale does not.
- The sizes of Mois des darons that follow the height left on the screen, such as its page title. They already change with the screen.
- The lyrics on Pragma's stage, whose size the musician sets.
- A word inside a drawing, such as « TALOS » in its medallion or a number of Archipel's board. It scales with its drawing.
- The + and − of Last Loop's map, whose size the map library sets inside a button of a fixed size.
- Margins and gaps, which hold the 44 px a finger needs.
