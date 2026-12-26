# A sharp top and a steady screen after a rotation

Tier 1, one application and the iPhone script, no table, no dependency.

**State on 2026-12-26: behaviours 1 to 4, 8 and 9 are delivered, 5 to 7 are not.** The strip against the blur ships unproved, because the operator asked for it that day after reading that no simulator run could show it. His phone is the proof. The jump after a turn is still open, and *What was tried* says why.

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

## How it is proved

- `scripts/iphone.sh` gains a step that adds the open page to the home screen and starts it from there. The same steps run on production before the fix, where they must show the blur and the jump, and on the preview after it.
- When the simulator does not show the defect before the fix, the check proves nothing, and the report says so.

## What was tried

- On the iOS 27.2 simulator the installed app opened on a blank white screen, with and without the inspector attached. The cause is unknown. A second installed app of the repository, tried as a control, never showed its icon, so it says nothing.
- On iOS 27.0 the run for the blur stopped before the app loaded, and three runs for the rotation got no Mac.
- So neither the blur nor the jump was seen. The strip at the top is the one of skip-bo 350, invisible on the page. Comment 6 of WebKit 324438 saw no change from an opaque toolbar, but that one started under the status bar and not at the top edge.
- A rewrite of the viewport tag after a turn was written and dropped. It put the page back 300 ms after the turn. The operator says the page already comes back by itself, and wants no jump at all.
- What would settle it is the iOS version of his phone. From 27.3 on, Apple's fix for the blur applies, by the comment on WebKit 324438.

## Out of scope

- The other installed apps of the repository, listed for the operator if the same strip would help them.
