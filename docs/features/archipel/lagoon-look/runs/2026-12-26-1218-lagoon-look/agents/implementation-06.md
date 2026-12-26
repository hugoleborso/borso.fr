---
status: done
summary: The home screen shows the island in the shape of an A made of the board's terrains, with the live sea foaming around it, above the name in Paytone One with its sand edge.
artifacts:
  - apps/archipel/art/figures/tiles.py
  - apps/archipel/art/figures/pack.py
  - apps/archipel/site/src/assets/logo-island.webp
  - apps/archipel/site/src/components/atoms/LogoIsland.tsx
  - apps/archipel/site/src/components/organisms/HomeScreen.tsx
  - apps/archipel/site/src/components/organisms/sea-shore.hook.ts
  - apps/archipel/site/src/lib/sea/logo-land.utils.ts
  - apps/archipel/site/src/lib/home-screen.core.ts
  - apps/archipel/site/index.html
  - apps/archipel/site/public/manifest.webmanifest
---

The logo takes the room the screen leaves, up to 320 px wide. In a room wider than it is tall, such as a sideways phone, it stands beside the name.

Measured on this tree:

- `logo-island.webp` weighs 39,398 bytes.
- 572 changed core tests passed, then the file of the sea's shore again after its last fix. 130 browser tests pass, the site builds, and the mutation run left no survivor. It covers `home-screen.core.ts` alone.
- Home was looked at in French at 390x640, 375x553, 375x667, 412x915, 320x568, 667x375 and 1280x720, with a lobby and a running game to go back to, with the join sheet open, and with reduced motion at 375x667 and 667x375. The page check printed nothing.
- The label « Reprendre la partie, à toi de jouer » was measured by writing it in the button. It fits one line at 375 px and takes two at 320 px.

What the player no longer sees on the home screen, because the mockup replaces the card of the last game with one yellow button: its seats, its points, its mode and the words « Partie en cours ». « Solo rapide » now reads « Solo contre 3 robots ».

Choices the plan did not make:

- An open lobby reads « Retourner au salon », which the mockup does not show.
- The labels of the bottom bar start with a capital, as on the mockups. Its icons are still outlines, where the mockups fill them.
- The foam starts further out around the logo, because its beach is wider than a board's. The scene of the sea carries that width.
- The thin second line of foam fades out on an island drawn under 43 px a tile, so on the logo and on small boards. The mockup of the logo has none.
- A still sea now follows an island that moves when the box around it changes size. It stayed behind when the yellow button appeared.

The other screens (creation, seats, lobby, account, groups, history, settings) were looked at at 375x553 with wider margins, which were then taken back. They already carry the look since slices 4 and 5, so only the browser colours and the bottom bar changed there. Wider margins pushed the settings further past a short phone, and the spec keeps those layouts. Join, rules, victory and replay were not opened again in this slice. Slice 5 looked at them.

What the next slices find:

- At 375x553 the creation screen and the settings scroll. That was seen with the wider margins and not measured without them.
- `max-h-67` of the logo is the height of its picture at 320 px wide.
