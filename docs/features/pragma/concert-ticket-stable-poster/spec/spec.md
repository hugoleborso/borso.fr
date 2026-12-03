# The concert ticket keeps one size while a phone scrolls

The operator filmed the public concert page at `pragma-music.fr` on an
iPhone in Safari. While he scrolls, the poster grows and shrinks, the ticket
jumps under his finger, and the "Je serai là !" bar briefly covers the
message. He asked why, then asked for the fix and its merge.

## Cause

The poster's height cap on a phone is
`calc(100dvh - 365px - …)` with a prize and `calc(100dvh - 275px - …)`
without one (`apps/pragma/site/src/components/organisms/ConcertTicket.tsx`).
`dvh` follows Safari's toolbar, which collapses and expands at each scroll.
Each change resizes the poster and moves everything below it. Observed on
17 frames sampled from the 11.6 s recording, the poster is taller in the frames
where the toolbar is collapsed.

## What a fan sees

1. Below 768 px, the poster's height cap uses the small viewport height
   (`svh`), which does not change while the toolbar moves. Scrolling no
   longer resizes the poster, so the ticket stays in place under the finger.
2. The cap keeps its offsets (365 px with a prize, 275 px without) and the
   safe-area term. With the toolbar expanded the poster has the same size as
   before. With it collapsed it no longer grows into the space the toolbar
   frees.
3. From 768 px nothing changes. The cap is `max-md:` only.
4. At 375 px wide the page does not scroll sideways, as before.

## The hour fits the date band

Visual validation found that in English at 375 px the poster layout's hour,
"7:39 PM", ended at 381.6 px and the ticket clipped "PM" (measured). The
date column, the gap and the hour needed 345 px in a band that leaves 303 px.
The recording shows the same hour touching the edge of a 402 px screen.

5. Below 768 px, the poster layout's hour scales with the screen width,
   from 21 px up to its 34 px size, so that "7:39 PM" in English ends inside
   the ticket from 375 px up. It reaches 34 px at 430 px wide.
6. If a longer date and hour still do not fit, such as "Wednesday,
   September" with "12:30 PM", the hour moves to a second line of the band
   instead of leaving the ticket.
7. The French hour, such as "19 h 39", follows the same size on a phone. It
   used to keep 34 px because it fitted.

## Out of scope

- The message below the prize coupon still makes the ticket taller than one
  phone screen when it is long. Fitting it would shrink the poster further,
  which is a product call.
- The fixed action bar keeps `bottom-0`. Safari moves fixed elements at the
  end of its toolbar animation, and that is not something the page controls.
