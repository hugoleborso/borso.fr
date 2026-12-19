# Archipel mockups: UX rationale

Pick a direction on these mockups and answer the eight closed questions at the end. The answers close the Designer perspective of `../spec/spec.md`.

## Goal

The operator and his friends get a phone game of settling, dice production, trading and building that feels like a native app and beats Colonist.io on their real complaints: paywall and ads, lost seats when a phone locks, weak bots. The smallest change that serves this step is static mockups plus this document. No application code is written.

Open `index.html` in a browser. It links every screen file, each with one caption per phone. `ls *.html` in this folder lists them. The PNG renders sit in `screenshots/`, one per file, at device scale 2.

## The visual world

Archipel is a night archipelago. The board is a dark lagoon, and everything you can act on glows like plankton. This is the signature move: legal spots, legal edges, your active timer and every primary button share one mint glow (`#5EE6C5`). A glow always means "you can tap this now".

- **Palette.** Deep teal ground, cream paper for cards and toasts, mint for action, amber for time pressure, coral red for loss. The publisher red, yellow and wood tones of the genre's best-known game are absent. So are Colonist.io's flat bright blue sea and cartoon tiles.
- **Tiles.** Muted gouache colours with stacked contour terraces, like a relief map. Each resource also has its own texture (pines, clay strata, grain rows, fleece dots, crags, dune ripples) and a glyph. A tile is identifiable without its colour.
- **Pieces.** A Hameau is a round disc, a Bourg is a rounded square with an inner ring, a Chemin is a capsule, a Navire is a hull with a cream sail. Every piece carries its owner's emblem cut into it. No piece is a house silhouette.
- **Type.** Nunito for the whole interface, because its round shapes read well at 11 to 13 px and its numerals are wide. Newsreader italic appears only in display moments (the logo, a victory, page titles of this deck). Both are inlined in each file, so nothing loads from the network.
- **Number tokens.** Cream discs with probability dots. Six and eight are coral and heavier. The token is the one place the genre convention stays, because players read it in a glance and a new form would cost every player a relearning.

## Screen skeleton

Every game screen has the same three bands. Players learn it once.

1. **Top strip, always visible.** One chip per opponent: emblem avatar, points, cards in hand, development cards, award badges, and a status tag (Oui, Contre, Défausse, Absent, Fini). The active player's chip gets the mint ring, which drains as their timer runs.
2. **Board, full bleed.** It runs under the status bar and the strip. A gradient scrim keeps the clock and the chips readable. Pinch zooms from 100 % to 250 %. A double tap on empty sea toggles fit and 150 %.
3. **Dock, under the thumb.** Your points, your hand as five cream cards with a count and a name, your development cards, then the action row. The primary action is always the widest button, bottom right, where the right thumb rests.

Everything else lives in a bottom sheet with a grabber. A sheet slides down to dismiss. Modal cards appear only twice, for the pause on a 7 in rush and the "Vous revoilà" summary, because both interrupt everyone and need protected focus.

## The board on a 375 px screen

At fit zoom a hex has a 35 px circumradius (measured in the mockup geometry). Vertices are 35 px apart and edge midpoints closer still. A 44 px target per spot is impossible at that scale. Four rules solve it.

- **Only legal spots are targets.** The distance rule forbids two settlements on adjacent vertices, so two legal settlement spots are at least two edges apart, 70 px at fit zoom. Each glowing ring gets a full 44 px hit area with no overlap. Illegal vertices do not respond.
- **Roads zoom first.** Entering road mode zooms to 150 %. Two edges that share a vertex have midpoints 0.87 radii apart, 47 px at that zoom, above 44 px. The road screen in `04-setup.html` shows the three targets around a fresh Hameau.
- **A tap snaps to the nearest legal target.** The hit area is the nearest-target region, capped at 44 px. A thumb that lands between two spots picks the closer one, never nothing.
- **Nothing commits on the first tap.** The first tap shows a ghost piece and a sheet with its cost and what the spot will produce ("7 points de récolte"). The confirm button stays at a fixed place under the thumb. Another tap moves the ghost. A double tap on a spot builds at once for players who know what they want.

The Brume and the expansion pieces target whole tiles, about 60 px wide at fit, so they need no zoom.

## The classic turn loop

The shortest turn is two taps: "Lancer les dés", then "Fin du tour". Everything in between is optional and starts from the dock.

- **Roll.** The dice show under the strip. Tiles with the rolled number light up. Each gain floats as a label on the piece that produced it ("+2 Minerai" on your Bourg), and one line sums up everyone's harvest. Your hand cards show a "+2" badge. No tap is needed to see any of it.
- **Build.** "Construire" shows a badge with how many things you can afford. Build mode is three taps: piece, spot, confirm.
- **Trade.** See the next section.
- **Play a card.** The Almanach card sits at the end of the hand row. A Vigie playable before the roll is announced by a quiet hint above the dock, never a popup.
- **End.** The primary button turns into "Fin du tour" after the roll.

With 5 or 6 players, classic adds a short build window between turns. It is amber, has its own countdown ring, and shows "Construire" and "Passer" only, so it never looks like your own turn (`05-main-turn.html`, fourth phone). The strip switches to compact chips without names.

## Player-to-player trading

Trading is the weakest part of existing apps on a phone. The mockups replace dragging cards with tapping, and chat with structured answers.

- **Compose by tapping.** Two rows of five resource tiles, "Vous donnez" and "Vous recevez". A tap adds one card, the small minus removes one. Each give tile shows how many you own. A suggestion line fills in the offer that unlocks your next build.
- **Send to everyone in one gesture.** All opponents are recipients by default. The recipients stack beside the button.
- **Answers arrive live, one row per player.** Accept, counter or thinking. The proposer chooses whom to deal with. The strip chips show the same answers, so the board stays informative behind the sheet.
- **A received offer never blocks.** It drops as a cream card under the strip, with its own countdown and the effect on your hand already computed ("Blé 3 → 2 · Minerai 0 → 1. Un Almanach devient possible"). Three answers, accept under the thumb.
- **A counter starts from the original.** The sheet opens pre-filled, and the changed tiles get an amber ring.
- **Bank and ports** share the same composer on a second tab, with the best rate filled in automatically.

Rejected: dragging cards onto a table (needs precision and two hands), one modal per incoming offer (blocks the board while not your turn), and negotiating in chat (the operator chose reactions only).

## Waiting for others

Another player's turn is preparation time, never dead time.

- **Live feed.** What the active player does appears as a pill on the board ("Léa construit un Chemin") and glows on the new piece.
- **Étal.** You post what you want and what you give. It shows as a small resource badge on your chip for everyone, so the active player sees the market before composing an offer.
- **Plan.** You place dotted plan pieces only you can see, to prepare your next build.
- **Reactions.** A long press on a player or on a journal line opens a wheel of eight reactions. Slide, release, sent. There is no text field anywhere.
- **Status.** The primary slot becomes a dashed, untappable box with the active player and their clock ("Léa joue · 0:38").

## The 7 and the Brume

- **Discard.** A sheet lists your five resources. Each tap moves one card to the discard pile. A progress bar and a counter say how many remain. "Pour moi" discards the cheapest cards for you. Opponent chips show who has finished.
- **Move the Brume.** The whole tile is the target. Before confirming you see who is blocked, what they lose, and how many cards you could steal. The friendly blocker option protects players at two points or fewer, and their tiles stop responding.
- **Steal.** Two player cards with their hand fanned and counted. One tap chooses, the button confirms.

## Rush

Rush is real time with no turns. The screen keeps the same skeleton and changes what sits in each band.

- **Clock and vote, always on top.** A ring counts down to the next roll. Beside it, the avatars of players who tapped "J'ai fini". When all active players are done, the dice roll at once. The ring turns amber, then red, in the last five seconds, and the number always stays visible, so the warning never depends on colour.
- **Build bar, always at the bottom.** Chemin, Hameau, Bourg and Almanach, each with its cost. A piece you can afford turns cream with a mint outline. One tap enters placement.
- **Live trades between the board and the dock.** A ticker shows offers as chips with a draining bar. "Prendre" accepts as is. The full list opens as a half sheet on demand, with one-line publishing. No counter in rush, to keep it fast.
- **Someone took your spot.** The first build the server commits wins. Your ghost turns into the other player's piece, a red ring pulses, the phone vibrates twice, and a toast says "Léa a été plus rapide. Vos 4 cartes sont rendues." The two remaining legal spots light up right away.
- **Pause on a 7.** The only stop. A card lists each player's task (you discard 4, Léa is discarding, Marc moves the Brume) and says when the clock resumes.
- **Next Brume mover.** The right to move the Brume rotates by seat. A small cloud badge sits on the next mover's chip at all times, and the pause card repeats it.

## Opponent information at a glance

The chip shows points, cards in hand and development cards as numbers with an icon each. Award badges sit on the chip corner: a road for Plus long chemin, a shield for Plus grande vigie. A bot gets a small robot face on its avatar. A tag under the chip carries one transient state at a time. Anything deeper (resources gained, trades made) belongs to the journal and the end statistics, to keep the strip within 56 px.

## Absence and reconnection

- **Grace, then a bot.** After a short grace delay an Amateur bot plays the seat. Others see an "Absent" tag on the chip and a one-time toast. The game never waits.
- **Coming back.** The returning player sees "Vous revoilà": what the bot did, what they received, what changed for the others, and one button, "Reprendre ma place". The view comes from the server state, not from what the phone remembered.

## Onboarding, lobby and room creation

- **Home.** "Reprendre" first when a game is live. "Solo rapide" starts a game against three Amateur bots in one tap. "Créer une partie" and "Rejoindre" share the next row.
- **Invite link.** The nickname field is focused with the keyboard up, a free emblem is preselected, and one button joins. No account, no install wall.
- **Create a game.** One screen for mode and rules, one for seats. Mode is a visual choice. Rush reveals its clock slider (20 to 45 s). Dice default to random, balanced is the other option. Friendly Brume, point target, map generator and the two expansions sit as native controls. Each bot seat has four levels (Débutant, Amateur, Confirmé, Expert) and a play style described in one sentence.
- **Lobby.** For the host, the room code is large enough to read aloud, and sharing is the primary action. The settings show as read-only chips. The host can start with players not ready, and a bot takes their place.
- **Account.** Optional, offered after the first game or from Profil, never before playing. Google, passkey, or e-mail and password, with a forgotten-password flow that does not reveal whether an account exists.

## End of game, history, groups, spectators

- **Victory.** Ranking with the point breakdown. "Revanche" keeps seats and settings and shows who has already accepted. "Garder ce groupe" turns the table into a friend group in one toggle.
- **Statistics.** A dice histogram with the expected count as a dashed line, and one sentence that says whether the dice were fair. Cards harvested per player, colour and icon together.
- **History and replay.** A list by period, a summary with key moments, and a replay on the real board with a scrubber, key-moment markers, step, play or pause, and speed. Hands can be revealed once the game is over.
- **Groups.** Each group has its leaderboard (wins in classic, rush and total), its past games, and "Rejouer avec ce groupe", which opens a room and notifies the members without a new link.
- **Spectator.** Opening the link of a full or started game explains why you cannot sit, then offers to watch live with hidden hands or to be notified for the rematch.

## Accessibility

- **Never colour alone.** Players have a colour and an emblem (circle, triangle, square, diamond, cross, hexagon). The six colours differ in hue and lightness, but they were not run through a colour-blindness simulator this session, so the emblem carries the identity. Resources have a colour, a glyph, a texture and a name on every card.
- **Targets.** Every control is at least 44 by 44 px. The board rules above keep board targets at 44 px too.
- **Contrast.** Cream on deep teal for text. Muted text uses a tinted grey-teal, not neutral grey. To check: contrast was chosen by eye in these mockups, not measured.
- **Motion and haptics.** Each effect has a still equivalent (a ring, a tag, a toast). Reduced motion swaps pulses for static outlines. Haptics can be turned off in Compte.
- **Text.** Interface text stays at 9.5 px or more, and those cases are labels under a number or an icon. Port labels on the board are 6.5 px at fit zoom and grow with the zoom. This is a known weak spot, and a long press on a port should open its rate in a sheet.

## Native feel checklist

The PWA runs standalone, so no browser chrome shows. Layouts respect the safe areas, including the home indicator. Sheets have grabbers and dismiss by swipe. Overscroll bounce on the game screen is disabled, so a pan never drags the page. There is no hover state anywhere. Haptic feedback is planned through the Vibration API. Unverified this session: iOS Safari is believed not to support that API, so iPhone players would get no vibration (Q7 below).

## Proposed names

All are original to this project. A trademark search was not run this session.

| Thing | Proposed | Alternatives |
| --- | --- | --- |
| Blocker piece | La Brume | Le Grain, La Marée basse, Le Calme plat |
| Sea blocker | Le Récif | Le Banc de sable, L'Épave |
| Development cards | Almanach | Carnet de bord, Gazette, Parchemins |
| Knight card and award | Vigie, Plus grande vigie | Guetteur, Sentinelle |
| Other cards | Bâtisseurs, Abondance, Accaparement, Phare | Chantier, Récolte, Embargo, Balise |
| Sea expansion | Haute Mer | Cap au large, Mers inconnues |
| City expansion | Remparts et Vigies | La Grande Marée, Cités du Phare |
| Pieces | Hameau, Bourg, Chemin, Navire | Comptoir, Cité, Sentier, Barque |

## Alternatives rejected

- **A side drawer or a tab bar inside the game.** It steals board width and hides opponents. The strip and the dock keep both visible.
- **Showing every vertex with a small dot.** 54 dots at 35 px spacing look like noise and invite mis-taps. Only legal spots glow.
- **Instant build with undo.** Undo is unsafe once dice or a steal follow, and in rush another player may have built next door. Confirm by default, double tap as the fast path (Q1).
- **A full-screen modal for each trade offer.** It blocks the board for the people not playing. Incoming offers are cards under the strip.
- **Text chat.** The operator chose reactions only. The wheel covers praise, frustration and urgency.
- **A light theme.** Game nights happen in the evening on the sofa. A dark ground also makes the glow read as the single signal (Q4).

## Open questions for the operator

**Q1. How does a build get confirmed?** Example: you tap a glowing spot to place a Hameau.
- (a) Tap shows a preview, a second tap on "Construire ici" builds, a double tap builds directly. Day to day, a mis-tap never costs resources. Recommended.
- (b) One tap builds, with an undo button for three seconds. Day to day, building is faster, but in rush another player may take the spot during the undo window.

**Q2. Does classic have a turn timer?** Example: Marc thinks for three minutes on his turn.
- (a) No timer by default, the host can set one at creation. Day to day, friends play at their own pace, and the host adds a clock for impatient tables. Recommended.
- (b) A 90 s timer always on. Day to day, games keep a steady rhythm, and slow players feel pushed.

**Q3. Are harvest scores shown on placement spots?** Example: the first Hameau screen shows "12" on each glowing spot.
- (a) On by default, turned off in Compte. Day to day, new friends place well from the first game. Recommended.
- (b) Off by default. Day to day, the board looks cleaner, and new players place worse.

**Q4. Dark theme only?** Example: playing outside in daylight.
- (a) Dark only in the first version. Day to day, one look to polish, and the glow signal stays unique. Recommended.
- (b) Dark and light. Day to day, better in sunlight, and every screen needs a second check.

**Q5. Can spectators send reactions?** Example: a friend watches your game from his couch.
- (a) Yes, limited to one reaction every few seconds. Day to day, spectators feel part of the night. Recommended.
- (b) No. Day to day, spectators are silent and players are never distracted.

**Q6. Which names do we keep?** Example: the cloud that blocks a tile.
- (a) The proposed column of the names table: La Brume, Almanach, Haute Mer, Remparts et Vigies. Day to day, these names appear on every card, chip and room setting. Recommended.
- (b) A mix from the alternatives column, named one by one.

**Q7. Is it fine that iPhones get no vibration?** Example: in rush, Léa takes your spot.
- (a) Yes. The red ring and the toast carry the signal on iPhone. Day to day, Android players feel a buzz and iPhone players only see it. Recommended.
- (b) No, ship a native iPhone wrapper. Day to day, everyone feels the buzz, and the app goes through a store, which the spec lists as out of scope.

**Q8. Can rush trade offers be countered?** Example: Brise offers 2 Laine for 1 Argile and you want to give only 1.
- (a) No. You take an offer as is or publish your own. Day to day, trades in rush settle in one tap. Recommended.
- (b) Yes, a counter opens the composer. Day to day, trades are fairer and slower, and offers expire mid-negotiation.
