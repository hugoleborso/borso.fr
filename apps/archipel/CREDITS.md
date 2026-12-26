# Credits

Third-party work that Archipel ships, with its author and its licence.

## Art and fonts

- Game icons from [game-icons.net](https://game-icons.net/), under
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shipped through
  `@iconify-json/game-icons`. The registry in
  `site/src/components/atoms/game-icon-paths.core.ts` bundles these, by author:

  - Delapouite: `angry-eyes`, `aqueduct`, `baby-face`, `brick-wall`, `cactus`, `card-exchange`, `castle-ruins`, `chest`, `coins-pile`, `cornucopia`, `dice-six-faces-five`, `dice-six-faces-four`, `dice-six-faces-one`, `dice-six-faces-six`, `dice-six-faces-three`, `dice-six-faces-two`, `drakkar`, `gold-nuggets`, `island`, `laurels-trophy`, `military-fort`, `money-stack`, `next-button`, `party-flags`, `pay-money`, `person`, `podium-winner`, `ram-profile`, `road`, `rolled-cloth`, `shaking-hands`, `spy`, `stone-wall`, `sword-brandish`, `thumb-up`, `trophy-cup`, `two-coins`, `upgrade`, `vertical-banner`, `village`, `wheelbarrow`.
  - Lorc: `anchor`, `brain`, `broken-heart`, `broken-shield`, `castle`, `checked-shield`, `cheerful`, `cloak-dagger`, `cowled`, `crossed-swords`, `crown-coin`, `crowned-skull`, `crystal-ball`, `gift-of-knowledge`, `hood`, `hourglass`, `laurel-crown`, `medal`, `open-book`, `pine-tree`, `poker-hand`, `rally-the-troops`, `rock`, `sands-of-time`, `scroll-unfurled`, `stone-tower`, `surprised`, `swap-bag`, `trade`, `wheat`, `wooden-sign`.
  - Faithtoken: `card-random`, `minerals`, `ore`.
  - Quoting: `card-play`.
  - Skoll: `mounted-knight`.

- Font of titles, buttons and digits [Paytone One](https://fonts.google.com/specimen/Paytone+One),
  copyright 2011 The Paytone Project Authors, under the
  [SIL Open Font License 1.1](https://openfontlicense.org/), shipped through
  `@fontsource/paytone-one`.

- Font of clocks [Oxanium](https://fonts.google.com/specimen/Oxanium), copyright 2019
  The Oxanium Project Authors, under the
  [SIL Open Font License 1.1](https://openfontlicense.org/), shipped through
  `@fontsource/oxanium`.

- Text font [Figtree](https://fonts.google.com/specimen/Figtree), copyright 2022
  The Figtree Project Authors, under the
  [SIL Open Font License 1.1](https://openfontlicense.org/), shipped through
  `@fontsource/figtree`.

- Interface icons from [Lucide](https://lucide.dev/), under the ISC licence,
  shipped through `lucide-react`.

## Sounds

Recordings from [OpenGameArt](https://opengameart.org/), each under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The files in
`site/src/assets/sounds/` are cut, levelled and encoded to MP3 from these:

- `dice.mp3` is `Holzwürfel_auf_Holztisch_3.flac` by Wuzzy, in [Wooden dice on wodden table roll](https://opengameart.org/content/wooden-dice-on-wodden-table-roll).
- `road.mp3` is `wood_hit_05.ogg` by rubberduck, in [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx).
- `ship.mp3` is `wood_misc_06.ogg` by rubberduck, in [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx).
- `settlement.mp3` is `wood2.aif` by Ogrebane, in [Wood and Metal Sound Effects: Volume 2](https://opengameart.org/content/wood-and-metal-sound-effects-volume-2).
- `city.mp3` is `wood_misc_04.ogg` by rubberduck, in [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx).
- `card.mp3` is `card-slide-5.ogg` by Kenney, in [54 Casino sound effects](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips).
- `cards.mp3` is `card-fan-1.ogg` by Kenney, in [54 Casino sound effects](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips).
- `trade.mp3` is `handleCoins2.ogg` by Kenney, in [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects).
- `blocker.mp3` is `wobble02.ogg` by Aidan_Walker, in [Boardgame piece wobbles](https://opengameart.org/content/boardgame-piece-wobbles).
- `refused.mp3` is `wood_misc_07.ogg` by rubberduck, in [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx).
- `offer.mp3` is `jingles_PIZZA08.ogg` by Kenney, in [85 Short music jingles](https://opengameart.org/content/85-short-music-jingles).
- `turn.mp3` is `jingles_PIZZA16.ogg` by Kenney, in [85 Short music jingles](https://opengameart.org/content/85-short-music-jingles).
- `win.mp3` is `jingles_PIZZA10.ogg` by Kenney, in [85 Short music jingles](https://opengameart.org/content/85-short-music-jingles).

## Code

### Scripted bot heuristics of jvstokes/catan

The Amateur bot's position value, spot value, style weights and move choice
are a TypeScript port of the scripted bots in `engine/catan.cpp` of
[jvstokes/catan](https://github.com/jvstokes/catan), read on 2026-12-20. The
ported files carry `SPDX-License-Identifier: MIT` and `SPDX-FileCopyrightText`
lines: `api/src/bots/greedy-value.core.ts`, `api/src/bots/bot-styles.core.ts`
and `api/src/bots/casual-bot.core.ts`. The source plays two seats. The
generalization to six seats, the trades with players and the expansions are
Archipel's own.

```text
MIT License

Copyright (c) 2026 Jackson Stokes

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
