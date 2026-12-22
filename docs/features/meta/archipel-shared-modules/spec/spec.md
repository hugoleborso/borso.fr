# Two modules Archipel shares with borso-fr and Last Loop Lépin

## Goal

Archipel draws maps from a seed and offers Google sign-in. Both already exist,
the seeded generator in borso-fr and the Google button in Last Loop Lépin.
Applications share code only through `packages/shared/`, so each module moves
there and its first application imports it. Whoever uses those two
applications sees no change.

## Behaviour

1. The Mondrian of borso-fr draws the same picture and gives it the same title
   for the same seed.
   Evidence: the reference sequence that `painting.utils.test.ts` asserted is
   asserted, unchanged, in
   `packages/shared/random/seeded-generator.utils.test.ts`.
2. The Google button of Last Loop Lépin keeps its text, its light theme, its
   width of at most 400 px, its position and its language. It takes a theme
   and a narrower width as options, which only Archipel passes.
   Evidence: `packages/shared/account-handling/browser/google-identity.adapter.test.ts`.
3. Signing in with Google on Last Loop Lépin sends the same credential to the
   same route.
4. The account options the four other applications build stay the same. The
   account e-mails and the anonymous account are off unless an application
   asks for them, which only Archipel does.
   Evidence: `packages/shared/account-handling/account-handling.core.test.ts`.
5. Pragma keeps `qrcode.react` 4.2.0, now named once in the catalogue of
   `pnpm-workspace.yaml`.
6. The five palettes of the Mondrian studio stay inside their column from 961 px
   up, in one row with one line at each edge. They stuck out by 23 px at
   1280 px, in production too. The review of this change found it.
7. On a phone, each option of the palette and animation selectors is separated
   from the next by one line, with one line at each edge. On a touch screen the
   name under each colour stays readable when the colours take two rows. Both
   were wrong in production too, and the same review found them.
8. The arrow of the studio's *Composer* button stays beside its word at every
   width. It dropped under it from 961 to 1280 px, in production too.

## Out of scope

- `apps/archipel/`, which `docs/features/archipel/core-game/` specifies and
  whose reports are there.
- A sign-in with a real Google account on Last Loop Lépin, which runs only in
  production (`docs/knowledge/last-loop-lepin-google-sign-in-runs-only-in-prod.md`).
