# Third-party notices

## Stockfish

`site/public/stockfish/` holds three files copied unmodified from the npm package `stockfish` 19.0.1, the lite single-threaded build of Stockfish compiled to WebAssembly ([ADR-2026-11-13T0003](../../docs/adr/2026-11-13T0003-stockfish-runs-as-two-vendored-unmodified-gpl-worker-files.md)).

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `stockfish-19-lite-single.js` | 28,230 | `ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a` |
| `stockfish-19-lite-single.wasm` | 1,845,971 | `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de` |
| `Copying.txt` | 35,821 | `0b383d5a63da644f628d99c33976ea6487ed89aaa59f0b3257992deac1171e6b` |

Stockfish.js is distributed under the GNU General Public License, version 3. The full licence text is `site/public/stockfish/Copying.txt`, and the application serves it at `/stockfish/Copying.txt`.

The notice the worker file carries, copied from its first lines:

```
Stockfish.js 19 (c) 2026, Chess.com, LLC
https://github.com/nmrugg/stockfish.js
License: GPLv3

Based on Stockfish (c) T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors.
https://github.com/official-stockfish/Stockfish

Nets by Chris Bao (sscg13)
https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d
```

The corresponding source is the upstream repository at tag `v19.0.1`: https://github.com/nmrugg/stockfish.js/tree/v19.0.1. The tag exists upstream (read with `git ls-remote --tags` on 2026-11-13).

The application runs the engine as a separate program and exchanges UCI text lines with it. Nothing imports it and no bundler touches it. `scripts/check-decks.setup.ts` refuses to run when a digest differs from the table above, and `site/src/opponent/stockfish-distribution.core.test.ts` compares the committed files to it.

## Lichess chess-openings

`site/src/openings/openings.json`, `site/public/openings.json` and `site/src/openings/untrained-openings.json` are built from the Lichess `chess-openings` dataset (https://github.com/lichess-org/chess-openings) at commit `3ba6b20d31b2e6125cb0e6a2e792f400717d9d39`, distributed under CC0 1.0 Universal.

## Wikipedia

The ideas in `content/decks/albin-countergambit/ideas.en.md` and `ideas.fr.md` take facts from the English Wikipedia article "Albin Countergambit" (https://en.wikipedia.org/wiki/Albin_Countergambit), distributed under the Creative Commons Attribution-ShareAlike 4.0 licence. The sentences are written for this application. A deck whose ideas file carries a `source: wikipedia` front matter shows the credit and the link under each of its ideas.

## Lichess puzzles

The problems of the training skills come from the Lichess puzzle database (https://database.lichess.org/#puzzles), distributed under CC0 1.0 Universal.

## Chess pieces

The pieces under `site/public/pieces/` are SVG files that other people drew. Every set but Font Awesome's was downloaded from https://github.com/lichess-org/lila/tree/master/public/piece, whose `COPYING.md` names the author and the licence of each. Sets whose licence forbids commercial use are left out.

| Folder | Set and author | Licence | Changes |
| --- | --- | --- | --- |
| `veillee` | MPchess, Maxime Chupin (https://github.com/chupinmaxime) | GPL 3.0 or later | Black became `#32162b`, white became `#fff9ea` |
| `tournament` | MPchess, Maxime Chupin | GPL 3.0 or later | None |
| `classic` | cburnett, Colin M.L. Burnett (https://en.wikipedia.org/wiki/User:Cburnett) | GPL 2.0 or later | None |
| `engraved` | merida, Armando Hernandez Marroquin | GPL 2.0 or later | None |
| `toy` | rhosgfx, RhosGFX | CC0 1.0 | None |
| `arcade` | rhosgfx, RhosGFX | CC0 1.0 | Recoloured |
| `paper` | Papercut, Nikolay Anzarov (https://nikoichu.itch.io) | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) | None |
| `stickers` | Papercut, Nikolay Anzarov | CC BY 4.0 | Recoloured |
| `grenadine` | Font Awesome Free 6.7.2 chess icons (https://fontawesome.com/license/free), Copyright 2024 Fonticons, Inc. | CC BY 4.0 | Recoloured, outlined |

The full text of the GNU General Public License, version 3, is `site/public/stockfish/Copying.txt`, served at `/stockfish/Copying.txt`. The SVG files are the source form of the pieces.

## Font Awesome Free

The pawn of the Coach tab in `site/src/components/atoms/icon-glyphs.ts` is the `chess-pawn` icon of Font Awesome Free 6.7.2 (https://fontawesome.com/icons/chess-pawn), Copyright 2024 Fonticons, Inc., distributed under the Creative Commons Attribution 4.0 licence.

## Phosphor Icons

The other glyphs in `site/src/components/atoms/icon-glyphs.ts` are copied from Phosphor Icons (https://phosphoricons.com).

```
MIT License

Copyright (c) 2023 Phosphor Icons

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

## Fonts

The files under `site/src/styles/fonts/` are subsets of these fonts, converted to WOFF2 and distributed under the SIL Open Font License, version 1.1.

- Alegreya Sans, Copyright 2013 The Alegreya Sans Project Authors (https://github.com/huertatipografica/Alegreya-Sans)
- Bricolage Grotesque, Copyright 2022 The Bricolage Grotesque Project Authors (https://github.com/ateliertriay/bricolage)
- Caprasimo, Copyright 2023 The Caprasimo Project Authors (https://github.com/docrepair-fonts/caprasimo-fonts)
- Gabarito, Copyright 2023 The Gabarito Project Authors (https://github.com/naipefoundry/gabarito)
- Rubik, Copyright 2015 The Rubik Project Authors (https://github.com/googlefonts/rubik)
- Shrikhand, Copyright (c) 2015 Jonny Pinhorn (jonpinhorn.typedesign@gmail.com)
- `arcade-display.woff2` is a modified version of a font by Juan Montoreano, Copyright (c) 2011 Juan Montoreano (juan@remolacha.biz), with Reserved Font Names "Lilita One". The subset carries another name because the licence reserves that one.

```
-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
