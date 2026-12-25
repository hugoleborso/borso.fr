# Archipel feels like a table: one perspective, a pace you can follow, and a board you act on

## Goal

A friend who plays Archipel on a computer understands what the bots just did,
builds by pressing the board itself, and never sees the board change size under
their eyes. The operator asked for it on 2026-12-24 after playing on a computer.

## What was seen

- The board is drawn from straight above. The pieces are rendered by a camera
  tilted 38 degrees (`TILT` in `apps/archipel/art/figures/lib.py`). Both share
  one picture, so the houses look laid on their side.
- A bot waits 2 s after the last record, then every bot move that follows is
  applied in the same request with no wait, up to 12
  (`isChainingBots` in `api/src/play/due-work.core.ts`). A whole bot turn, and
  the next bots' turns, reach the screen at once.
- On the wide table an offer adds a line between the board and the hand, so the
  board shrinks, then grows back (behaviour 8 of the desktop-table spec, which
  this spec replaces).
- A refused offer stays on the screen of the seat that refused it until every
  other seat has answered (`selectTradeMoment` in
  `site/src/lib/game-screen.core.ts`), so the refusal looks ignored. Each bot
  also offers after each of its rolls, with no memory of what was refused
  (`proposeOneOffer` in `api/src/bots/bot-trade.core.ts`), so the same offer
  comes back every round.
- Cards cannot be pressed while the player's own offer is open
  (`canLiftHandCards` in `site/src/lib/game-hand.core.ts`).

## Behaviours

### One perspective

1. The board is seen from the camera of the pieces, tilted 38 degrees, at every
   width. Everything lying on the ground is foreshortened by the same factor:
   tiles, coast, number tokens, marks, roads. Roads follow the edges of the
   tiles and join at the corners.
2. Tiles and number tokens have a visible thickness, lit from the upper left as
   the pieces are.
3. The robber stands in the middle of its tile, on the number token when there is
   one. It covers no settlement, city, defender or road of any corner or edge of
   the tile, and none covers it. Hiding part of the number is accepted (operator,
   2026-12-24). The pirate is unchanged.
4. A port is one object in the same style as the pieces, not a coin with a label
   under it: a moored merchant ship whose sail carries the resource and the rate.
   A 3:1 port carries only its rate. Wooden piers lead from the ship to the two
   corners it serves. The rate stays readable at 375 px wide.

### A pace you can follow

5. Each bot move reaches the screen on its own. A bot waits 1.5 s after the last
   move, 2.5 s after a roll, and 2.5 s after the end of a turn before the next
   one starts. These are guesses to tune, kept as named constants.
6. Bots that owe an answer to the same question (an offer, a discard) still
   answer together, so an offer to three bots is not slower than today.
7. Every roll, by anyone, tumbles large over the middle of the board for about a
   second, stops on the faces drawn, then rests in the corner. With reduced
   motion asked by the device, the faces show at once.
8. The table makes a short distinct sound for: dice, road, ship, settlement,
   city, a card bought or played, cards received by the viewer, a trade closed,
   the robber moved, a refused action, plus today's offer, turn and win. They
   follow the sound setting. Every sound is a recording taken from a sound bank,
   none is synthesised (operator, 2026-12-24). The bank's licence allows
   shipping the file in a public site and repository, public domain (CC0) first,
   and `apps/archipel/CREDITS.md` names each file, its author, source and
   licence. The app serves the files itself, small enough not to delay the table.

### Acting on the board

9. On the viewer's turn, with nothing chosen, every spot where they can build
   something they can pay shows a discreet mark. Pressing one opens, next to the
   spot, a bubble with one button per thing that can be built there (road, ship,
   settlement, city, wall, defender). Pressing a button builds it.
   Pressing elsewhere, or Escape, closes the bubble.
10. The build tiles still work, and narrow the marks to one kind. Every placement
    goes through the same bubble, in the setup too, so the confirm bar no longer
    shows for a placement. It stays for what has no spot, such as buying a card.
    Moving the robber or the pirate goes through the bubble too: pressing a tile
    opens it beside the tile with the rendered piece on its one button, and only
    that button moves it (operator, 2026-12-24).
11. The bubble stays whole inside the board, at 375 px too.

### Nothing resizes

12. Invariant: in a running game, no action, offer, decision or move of anyone
    changes the size or the position of the board, nor its zoom. Only the window
    and the player's own pinch or wheel do. The trade tray, the confirm bar and a
    rush offer float over the edge of the board instead of pushing it.
13. The hand, the build tiles, the opponents' panels and the log keep their place
    and size too, whatever the state of the game shows in them. A panel or sheet
    the player opens on purpose may cover them.
14. A test in a real browser measures the board before, during and after an
    incoming offer, an own draft, the end of the setup and a pending purchase, on
    the wide table and at 375 px, and fails when it moves by a pixel.

### Reading the table

15. The bank is visible: how many cards of each resource are left, of each
    commodity in a cities game, and of the development deck. On the wide table it
    is a row of the right column, always there. On a phone, where that room does
    not exist, it is in the player's own seat sheet.
16. A price shows each resource as its coloured icon on a white card, the
    reverse of the cards in hand, whose look does not change.
17. From 1024 px wide the last roll, the main round button, the build tiles, the
    hand and the round buttons are larger: dice at least 52 px, main button at
    least 88 px, build pieces at least 32 px. Below 1024 px their size is unchanged.

### Whose turn it is

22. One glance tells who is playing. Their panel is lit and marked by a turn
    icon, and the others are quieter. The board keeps its own wooden frame, with
    at most a hairline of 2 px in the colour of the player whose turn it is: no
    thick coloured border and no glow over the board, which draw the eye away
    from the game (operator, 2026-12-24). On the viewer's own turn, the viewer's
    own tile and hand are lit in a way no opponent's turn is. The change of
    player is animated once, and shows at once with reduced motion. A seat that
    owes an answer out of its turn (a discard, an offer) has a mark of its own,
    different from the turn's. In a rush game, where nobody has the turn, no seat
    is lit as playing. None of it resizes or moves anything (behaviours 12 and
    13), adds a word, or relies on colour alone.
27. No card, tray, row or notice carries a coloured stripe on one side
    (operator, 2026-12-24). The player a trade comes from is told by the name
    chip it already shows, and a seat in a list by a swatch or a piece. A lint
    rule refuses the stripe.
28. A road, a settlement, a city, a ship, a city wall and a defender are shown by
    the game's own rendered pieces, not by a drawn icon: on the build tiles, in
    the bubble of the board, on the main round button, in the setup steps, in the
    log and in the seat panels. The longest road and the length of a road are
    shown by the same rendered road. A card that gives a road, a wall or a city is
    shown by that piece in the bubble and in the log; the face of the card itself
    keeps its printed symbol. They take the colour of the player concerned,
    the viewer's own where the choice is theirs. A piece that cannot be built now
    is quieter but still recognisable.

### Trading

18. Refusing an offer takes one press: the offer leaves the viewer's screen at
    once and does not come back, even while other seats have yet to answer. An
    offer the viewer accepted or countered stays, marked as such, as today.
19. A bot remembers a refusal made by a person. For the two rounds that follow,
    it does not address to them the same card asked for the same card given that
    they refused. A bot's refusal costs nobody a press, so it is not remembered. It may address it to the others. Two rounds is a guess to
    tune, kept as a named constant.
20. A player edits their open offer by pressing a card of their hand or of the
    offer itself. The offer opens again as a draft holding its terms with that
    change, and nobody can accept the old terms from then on. Sending the draft
    replaces the offer. Cancelling it leaves no offer open.

### Stealing

21. When the robber or the pirate lands where only one player can be robbed, the
    card is stolen at once, with no sheet and no press
    after the one that confirmed the move. The sheet still opens
    when two players or more can be robbed. The log and the replay show the steal
    as before, and a game already waiting on such a choice when this ships goes
    on by itself.

### Amateur bots a good casual player can beat

The operator, who calls themself rather good, lost clearly to Amateur bots on
2026-12-24, and none took their offers of two or three cards for one. Production games of
Archipel cannot be read from a session, so the measures below are simulated.

23. A bot of every level sees the worth of extra cards. An extra card
    used to weigh less than the margin a bot asks of a trade, so two cards for
    one were refused unless they completed a purchase (measured, ADR
    2026-12-20T1000).
24. An Amateur is an easy trading partner. It accepts two cards or more for one,
    except when the card asked breaks a purchase other than a road or a ship it
    can make now or when the partner could win in one turn. A purchase is a new
    piece, a development card or a city improvement, not the upkeep of a
    defender it already has. It accepts one for one when the card received
    serves its next purchase and the card asked does not. Measured over simulated
    positions, it accepts at least 80 % of the three-for-one offers and 65 % of
    the two-for-one offers it can honour.
25. An Amateur plays like a casual player: its first corners are good, not always
    the best, its robber does not hunt the leader, and it misses the best move
    from time to time. It still never plays a senseless move. Measured over
    simulated four-seat games, today's Amateur, standing in for a good player,
    wins 40 to 50 % of its games against three new Amateurs, where equal players
    win 25 %.
26. The order of the levels holds: each level still beats the one below. The
    strength of Débutant, Confirmé and Expert does not change beyond what
    behaviour 23 brings.

## Out of scope

- The rules, the bots' choices other than behaviours 19 and 23 to 26, and the
  look of the hand's cards.
- The replay's controls. Its board follows behaviours 1 to 4, being the same one.
- Music.
