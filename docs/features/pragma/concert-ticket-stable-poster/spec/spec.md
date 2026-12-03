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

## Out of scope

- The message below the prize coupon still makes the ticket taller than one
  phone screen when it is long. Fitting it would shrink the poster further,
  which is a product call.
- The fixed action bar keeps `bottom-0`. Safari moves fixed elements at the
  end of its toolbar animation, and that is not something the page controls.
