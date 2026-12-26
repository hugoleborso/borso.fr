# A sharp top and a steady screen after a rotation

Tier 1, one application and the iPhone script, no table, no dependency.

**State on 2026-12-26: behaviours 1 to 4, 8 and 9 are in production, 5 to 7 and 10 to 16 are this change.** The strip against the blur shipped unproved, because the operator asked for it that day after reading that no simulator run could show it. His phone is the proof.

## Who it is for and what changes

The operator, on the app installed on his iPhone. The top of every screen is sharp, and turning the phone sideways and back leaves the screen as it was. He wrote on 2026-12-25: « Il y'a un flou inutile en haut de l'app, et un saut d'ui après un passage portait paysage portrait ».

## Evidence

- His screenshots of 2026-12-25 show the progress beads, *Combo* and *Search an opening* blurred down to about 45 pt under the status bar (estimated on the picture).
- Read the same day: the app has no blur in its styles. The page declares `viewport-fit=cover` and the manifest `standalone`, with no status bar tag.
- [WebKit 324438](https://bugs.webkit.org/show_bug.cgi?id=324438): iOS 27 blurs the top of installed web apps. A comment says that iOS 27.3 fixes it, from Apple's release notes, which could not be read here. The version of his iPhone is unknown.
- [skip-bo 350](https://github.com/klbsjpolp/skip-bo/pull/350): a fixed opaque strip that touches the top edge removes the blur, checked by its author on an iOS 27.2 simulator in an installed app. Other reports disagree on what an opaque bar changes, so it is proved here before it ships.
- The status bar tag is read when the icon is added. Changing it would need the app removed and added again, which can erase what the phone alone holds. The production review log had no row on 2026-12-25, so his progress may live only there.
- [WebKit 322083](https://bugs.webkit.org/show_bug.cgi?id=322083): in an installed app, a rotation can leave the page shifted by the height of the status bar. The report covers portrait to landscape. Which part of the app jumps on his phone is not known yet.

## Behaviours

1. In the installed app on an iPhone, nothing under the status bar is blurred or faded, on every screen, scrolled or not.
2. The fix reaches the app already installed at its next start. It never asks him to remove the app and add it again.
3. The status bar keeps the colour of the page behind it, on the green screens and on the cream ones.
4. Whatever is added at the top takes no tap, adds no height, and does not show in a browser tab.
5. After portrait, landscape, then portrait, every screen is where it was before: the same position of the header, the board, the panel and the tab bar, the same height, no band, no scroll left over. The same holds after two turns in a row and after a turn during a move or an open sheet.
6. A tap after a rotation reaches what is under the finger.
7. A rotation during a session loses nothing: the card, the answer and the line being played stay.
8. *Coach* fits a phone held sideways with no scroll. It is 572 px high in 390 at 844×390 (measured on 2026-12-26), so a turn there also moves the page.
9. The layout of [one-glance-screens](../../one-glance-screens/spec/spec.md), behaviours 6 to 11, does not change.

10. After a turn, the tab bar and every other bar held to an edge take their final width in the first layout. No layout in between shows them at the size of the other orientation. An open sheet and the goal screen follow the same rule. The one thing iOS reports a layout late, for 13 to 78 ms inside its own turn animation (measured), is the room it keeps for the notch and the home indicator. The bars move by that room once it comes, 14 px at the bottom.
11. The app never moves the page after a turn to put it back. The operator refused that on 2026-12-26: « Juste après c'est déjà ce qu'il se passe mais c'est moche j'aimerais éviter ce bug tt court ».
12. The long list of games still scrolls under the tab bar, still draws only the rows near the screen, and still comes back to its place after a game is closed.
13. On a computer the page still scrolls with the wheel over the tab bar, and with the keys after a tab is clicked. No bar hides a part of the scrollbar, at any width. When a screen that scrolls opens, the header, the content and the tabs stay in place, as long as the window has room for the scrollbar beside them.
14. At the end of a session on a phone with a home indicator, nothing of the list shows under *Done* and *Again*.
15. *Train*, and *Lichess*, *Wikipedia* and *Stockfish* in *Credits*, fit 375×553 with no scroll, in French and in English. The texts of *Credits* are shorter for that, and keep each licence and each link. *Artwork* stays a list that scrolls.
16. The buttons held at the bottom of a deck and of a session line up with the list above them, at every width. In *Settings*, the picture of a board or of a piece set never covers the frame of the picked one.

## Why the page jumps

Measured on 2026-12-26 on the iPhone simulator, with production opened edge to edge in a small app, filmed, and its positions read at each frame.

- On every turn back to portrait of a page left as it is, WebKit first lays the tab bar out 874 px wide on a 402 px screen, then lays it out again at 402 px. Only two of the four tabs fit until then. On a turn to landscape its height is the stale side, 702 or 798 px instead of 326.
- The header and the content, which are in the flow, are right in the first layout. Only `position: fixed` elements are late.
- The second layout usually follows within about 150 ms. When the phone is busy it came up to 1.9 s later, and the film shows the wide tab bar all that time.
- With the scroll moved from the document to the shell, one element inside `#root`, the wrong layout never appeared on a turn back to portrait. The tab bar is `sticky` in that shell, and the other bars and sheets are `absolute` in `#root`. A tab bar still `fixed` but sized in viewport units showed it in 2 turns out of 8. A `sticky` one, with the document still scrolling, was laid out 195 px too low on 2 turns to landscape out of 2.
- Once, the film also showed the whole *Train* page in its landscape drawing for about 1.7 s after a turn, while its positions were already right. That is a late drawing, not a wrong layout. Whether the change removes it is not known.

## The keyboard, checked because Pragma broke there

[A dantotsu of Pragma](../../../../dantotsus/the-shell-that-scrolled-inside-a-window-that-still-could.md) tells how a shell that scrolled inside the window stayed lifted once the iPhone keyboard closed. On the simulator the name field of *Games* was focused and left six times with the new shape and six times with production. The keyboard lifted the page by 102 px, and the page came back to 0 each time, the same with both. Pragma's window could still scroll by itself. Here `overflow: hidden` on the page takes that away.

## What the new shape changes besides

- In Safari, outside the installed app, the address bar should no longer fold while a list scrolls (inferred).
- A tap on the clock no longer brings a list back to its top (inferred). On the simulator the view that scrolls answers `scrollsToTop` false, and the page behind it, which answers true, has nothing to scroll.

## How it is proved

- `scripts/iphone.sh` gains a step that adds the open page to the home screen and starts it from there. The same steps run on production before the fix, where they must show the blur and the jump, and on the preview after it.
- The turn was measured on 2026-12-26 in a small app that shows the page edge to edge, production beside the built branch, three times each, on *Coach*, *Train*, *Games* at its top, *Games* scrolled by 900 px, and an open *Settings* sheet ([run 51962621802](https://github.com/hugoleborso/borso.fr/actions/runs/51962621802)). Back in portrait, production laid the tab bar out at the landscape width in the 14 turns that could be read out of 15, and the sheet in 3 out of 3. The fifteenth came before the page had loaded. The branch did in none of 15, and its sheet in none of 3. The list stayed at 900 px. In one of the three turns the sheet was 37 px taller for 2 ms, less than a frame, for a reason not found.
- When the simulator does not show the defect before the fix, the check proves nothing, and the report says so.

## What was tried

- On the iOS 27.2 simulator the installed app opened on a blank white screen, with and without the inspector attached. The cause is unknown. A second installed app of the repository, tried as a control, never showed its icon, so it says nothing.
- On iOS 27.0 the run for the blur stopped before the app loaded, and three runs for the rotation got no Mac.
- So neither the blur nor the jump was seen in an installed app. The jump was seen later that day in the small app of *How it is proved*. The strip at the top is the one of skip-bo 350, invisible on the page. Comment 6 of WebKit 324438 saw no change from an opaque toolbar, but that one started under the status bar and not at the top edge.
- A rewrite of the viewport tag after a turn was written and dropped. It put the page back 300 ms after the turn. The operator says the page already comes back by itself, and wants no jump at all.
- What would settle it is the iOS version of his phone. From 27.3 on, Apple's fix for the blur applies, by the comment on WebKit 324438.

## Out of scope

- The other installed apps of the repository, listed for the operator if the same strip would help them.
