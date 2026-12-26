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
3. On a stacked ticket, the poster's height is capped so the day of the
   date band shows whole above the action bar's button on the first screen.
   The cap is the screen's small height less the action bar's bottom
   padding, which is the bottom safe area and at least 28 px, and less
   200 px on a phone or 232 px from 768 px. The 200 px is the 62 px above the
   ticket, the action bar's 72 px above that padding, and about 66 px of
   date band. From 768 px the space above the ticket is 94 px, 32 px more.
   On a phone held sideways the poster and the date band sit side by side, in
   a 15rem band, so the poster, the day and the hour show whole on the first
   screen whatever the poster's proportions. The cap there is 60 px higher.
4. Nothing is cropped. A ticket without a poster changes only as bullet 7
   says.
5. While the poster loads, or if it fails to load, its part is an A4 frame.
   On a stacked ticket the frame is as wide as an A4 poster at the cap, or
   the full width when that is narrower. A poster partly received is neither
   cropped nor stretched. Where its proportions are not the frame's, black
   shows beside it or above and below it until it has loaded. Once a poster
   has loaded, the ticket keeps the poster's width while a member's next one
   loads. It returns to the A4 frame when that one fails, or when no poster
   was left on screen. From 768 px the action bar of a stacked ticket spans
   the screen, and its buttons keep a 440 px column.
6. At 375 px wide the page does not scroll sideways.
7. Visual validation found that a ticket without a poster, from 768 to
   1023 px, wrote "Punk Paradise" at 60 px in a 248 px column, so "Paradise"
   ran 45 px past the ticket's border (measured at 768 px, on `main` too).
   Its venue keeps its 32 px size until 1024 px, where the column is wide
   enough for 60 px.

## Previews keep the poster

The operator asked to test the ticket on the preview and found no poster:
previews null `session.poster_s3_key`, because the poster object lives in
production's bucket. He asked to keep the poster data.

8. A new preview clones each concert's poster key, and its API signs the
   poster against production's uploads bucket when its own bucket lacks the
   key, as for takes. It reads `poster/*` there and writes nothing
   ([ADR-2026-12-09T1308](../../../../adr/2026-12-09T1308-pragma-previews-clone-posters-and-read-them-from-production.md)).
9. A poster uploaded on a preview still goes to the preview's own bucket and
   is read from there.

## Out of scope

- A landscape poster, or a message long enough that the side-by-side ticket
  would be wider than the screen, overflows its part and is clipped at its
  edge. No such poster or message exists today (guess, not measured in prod).
- The coupon no longer has to fit on the first phone screen. The operator said
  the ticket already does not fit on one screen and set the date as the check.
