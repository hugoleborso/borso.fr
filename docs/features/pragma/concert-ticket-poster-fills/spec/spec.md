# The concert poster fills its part of the ticket

The operator saw black bands around the poster on the public concert page, on
desktop and on an iPhone 16, and asked for none. He asked to size the poster's
part of the ticket to the poster instead, and set one check for the phone: the
start of the date stays visible on the first screen.

## Cause

The poster's part has the ticket's proportions, not the poster's. The poster is
shown whole, so the dark stage colour fills the rest (measured locally with his
A4 poster):

- At 1280 px wide the poster's part is 454×703 px and the poster 454×645 px. The
  details column on the right sets the height, so a 29 px band shows above and
  below.
- At 393×852 px the poster's height is capped at 459 px so the coupon fits on one
  screen, which shrinks it to 323 px wide in a 357 px ticket. A 17 px band shows
  on each side.

## What a fan sees

1. On a wide screen, the details column keeps a fixed width and sets the
   ticket's height. The poster's part takes the poster's width at that height,
   so the poster touches every edge of its part and is not cropped.
2. Side by side needs room. With the A4 poster and the operator's message the
   ticket is 980 px wide with a 28rem details column (measured). From 1024 px
   a ticket with a poster sits side by side, and between 1024 and 1279 px the
   page's side margin drops from 48 px to 20 px so it fits. The margin drops
   only on a page whose ticket has a poster. Below 1024 px a
   ticket with a poster stacks like on a phone. A ticket without a poster
   keeps its 768 px breakpoint.
3. On a stacked ticket, the poster's height is capped so the top of the date
   band shows above the action bar on the first screen. The cap is the
   screen's small height less 200 px and less the action bar's bottom
   padding, which is the bottom safe area and at least 28 px. On a phone the
   200 px is the 62 px above the ticket, the action bar's 72 px above that
   padding, and about 66 px of date band, so its day shows whole.
4. Nothing is cropped. A ticket without a poster changes only as bullet 7
   says.
5. While the poster loads, or if it fails to load, its part keeps the A4
   proportions. A stacked ticket keeps the full width until the poster has
   loaded, then takes the poster's width.
6. At 375 px wide the page does not scroll sideways.
7. Visual validation found that a ticket without a poster, from 768 to
   1023 px, wrote "Punk Paradise" at 60 px in a 248 px column, so "Paradise"
   ran 45 px past the ticket's border (measured at 768 px, on `main` too).
   Its venue keeps its 32 px size until 1024 px, where the column is wide
   enough for 60 px.

## Out of scope

- A landscape poster, or a message long enough that the side-by-side ticket
  would be wider than the screen, overflows its part and is clipped at its
  edge. No such poster or message exists today (guess, not measured in prod).
- The coupon no longer has to fit on the first phone screen. The operator said
  the ticket already does not fit on one screen and set the date as the check.
