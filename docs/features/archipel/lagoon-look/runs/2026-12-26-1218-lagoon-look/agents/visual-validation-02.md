---
status: failed
summary: "The visual validation fails in its second round on eight visible defects seen on the screens (D10 to D17), and no row taken from the spec fails."
artifacts:
  - docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0132.md
---

A fix round starts from the FAIL rows. They are defects of the code.

Findings:

- D10 (FAIL): An e-mail address has no upper bound, and the profile prints it. An address of 246 characters was accepted. At 375 x 553 it takes eight lines and pushes « Se déconnecter » out of the window: the profile is 622 px high in 553 px and scrolls. It fits at 390 x 650 and above.
- D11 (FAIL): In the open seat, the round badge of a player's state covers letters of the name. Seen at 375 px and 320 px with `Capitaine Barbe-Rousse B` and 24 W, player offline, at four and six seats. The badge ends at 30.5 px and the name starts at 25.5 px. The badge stands clear of the name on the wide table.
- D12 (FAIL): On the summary of a six-seat game, the board is off centre and its ports stand far from it on long poles. Seen at 375, 390 and 667 px; at 375 px the board spans 178 to 333 px. It is centred at 320, 412 and 1280 px, but its ports still stand on long poles at 320 px. The four-seat summary is centred. The previous report shows the same picture and did not name it.
- D13 (FAIL): On the victory screen, the disc of a winning person hides the crown, and only two points stick out like horns. It is the same at the six sizes. Around a winning robot the crown reads well.
- D14 (FAIL): The own seat's sheet shows the lower edges of two white panels on its white ground. It is the defect of D8 on another sheet. At 1280 px the sheet holds one panel, so one edge shows.
- D15 (FAIL): While the sea is dimmed, a hairline runs across it along the edge of the board area. Seen while placing a road at 667 x 375, dark on the left and bright on the right, and at 412 x 720 with 2.625 pixels per point, bright under the board over the whole width. Nothing shows at 375, 390 and 1280 px, where the board area starts on a whole pixel.
- D16 (FAIL): The answers to an offer sent cut the nicknames of people. At 320 px the name reads « Capitaine Barbe-Rousse.. », and at 667 px « Capitaine Barbe-… ». At 375 px 24 W are cut, and the top of their first line is shaved. The bot names are whole everywhere.
- D17 (FAIL): On the wide table of a six-seat game with sea and cities, the « Construire » panel cuts the sixth seat in half. Seen at 1280 px. With six seats, the track and the bank, the log is too short for the panel, so it climbs over the bank, the track and the last seat. With four seats it covers the log alone, as in the mockup.
- Notes, Question: with six seats at 320 px, the seats are 40 px wide to the touch. Does the 44 px rule of row 20 cover the row of seats, or only the buttons drawn over the board?

Disclosures:

- 06 (UNVERIFIABLE): Trees, sheep, bricks, sheaves and mountains are at 85 % of their first mockup size. The board mockups show the final size only.
- 16b (UNVERIFIABLE): with its content and its layout unchanged. The look was checked on every screen of the row. That nothing else moved needs pictures of the old screens.
- 24 (UNVERIFIABLE): The digits, in Safari on an iPhone simulator. The digits are whole in Chromium at every size. Safari was not tested.
