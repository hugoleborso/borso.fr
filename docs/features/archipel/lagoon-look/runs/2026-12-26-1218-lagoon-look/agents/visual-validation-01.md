---
status: failed
summary: "The visual validation fails on 11 rows: a log line that names no player (13a), 24-character nicknames that overflow the open seat (18), and nine visible defects (D1 to D9)."
artifacts:
  - docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-26-2334.md
---

A fix round starts from the FAIL rows. They are defects of the code.

Findings:

- 13a (FAIL): Each line of the log names its player, beside their face or their bot's. The line of a build window closed by the clock shows an hourglass alone, with no face and no name. The seat whose window closed is known to the game. It happens on the phone and on the wide table.
- 18 (FAIL): A nickname of 24 characters fits the open seat on two lines. At 375 px with four seats, `Capitaine Barbe-Rousse B` takes three lines, and 24 W take four lines cut by 3 px at the top and the bottom. With six seats, 24 W take three lines, pass the tile by 5 px and push the points above the window. At 412 px and at 1280 px the names fit.
- D1 (FAIL): At 320 px the name of the open seat is broken into fragments that leave the tile and cover the clock. The tile gives the name so little width that it breaks inside words. With six seats « À toi » is spelled one letter per line.
- D2 (FAIL): At 320 px in a rush the shared clock is cut by the edge of the window. With four seats the clock ends at 332 px in a 320 px window. With six seats it ends at 326 px.
- D3 (FAIL): A trade offer cuts the name of its proposer, « Robot amat… », beside free room. The name sits in a tag narrower than the room left in the row. Once an offer is sent, its answers cut the three bot names the same way.
- D4 (FAIL): On the wide table the pause chip of a rush covers the resource of the top port. The chip hides the resource of a 2:1 port, so its rate reads without its card. On the phone the chip stands above the board.
- D5 (FAIL): While the robber moves, or a piece is placed, the dimmed sea stops on a straight line above the hand. The dim layer covers the board area only. The sea goes on under it, bright, so its lower edge reads as a seam. At 1280 px the right edge shows too.
- D6 (FAIL): A theft between two long names wraps to two lines in the log pill, and its icon is pushed to the top edge. The pill is one line high. The name is cut at « WWWWW… » while a blank stays beside it.
- D7 (FAIL): On the invitation, a taken red is drawn grey and a taken blue looks like a free, stronger blue. Taken colours are drawn half transparent. Over the sea, red turns slate grey and blue turns a full blue. In the colour sheet of the lobby, on white, they read as faded.
- D8 (FAIL): The sheet that names a group shows the lower edge of a second white panel under its button. It shows at each of the six sizes, and also after a win, on the sheet of « Garder ce groupe ».
- D9 (FAIL): At 320 px two labels are cut, « Garder ce grou… » and « Ressour… ». Both labels are whole from 375 px.
- Notes, Question: the panel of an absence closes by itself when a turn lost to the clock ends, after 13 s in the run watched. A player who looked away then finds no trace but the log. Should it stay until pressed?
- Notes, Question: a thin frame in the colour of the playing seat still surrounds the board, and the resource icons differ from the mockups, such as a ram's head for wool. The spec names neither. Are both kept on purpose?

Disclosures:

- 06 (UNVERIFIABLE): Trees, sheep, bricks, sheaves and mountains are at 85 % of their first mockup size. The brief holds the final mockups. They do not say what 100 % was.
- 09d (UNVERIFIABLE): The mist drifts slowly. Two pictures of the sea game differ, but the waves around the mist move too. With reduced motion nothing moves.
- 16b (UNVERIFIABLE): with its content and its layout unchanged. The look was checked on every screen. That nothing else moved needs pictures of the old screens.
- 24 (UNVERIFIABLE): The digits, in Safari on an iPhone simulator. The digits are whole in Chromium at every size. Safari was not tested.
- D10 (UNVERIFIABLE): An e-mail address has no upper bound, and the profile prints it. The profile wraps the address, so it may only grow tall. This was read in the code and not seen.
