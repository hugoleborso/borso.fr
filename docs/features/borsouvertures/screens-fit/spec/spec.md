# Every Borsouvertures screen fits, and says less

## Goal

The reader sees each screen whole, on a phone and on a laptop. The only thing that scrolls is one list of the same elements, or a long text opened on purpose in its own viewer. The smallest change that gets there is to delete or shorten text, then split the screens that hold unlike sections with the tabs the app already has. No data and no action goes away.

## Measured today

Measured on 2026-12-23 on the local app, in French, with 64 games, 40 analyses and 3,220 answers. The view is 667 px high at 375 px wide and 720 px high at 1280 px wide. A sheet shows 587 px and 634 px. "List" is the part of the height that one list of the same elements explains.

| Screen | Width | Content | View | What overflows |
| --- | --- | --- | --- | --- |
| Progress, Openings, 5 openings shown | 375 / 1280 | 1851 / 1807 | 667 / 720 | Level card, overall figures and caption above a list of 957 / 913 |
| Progress, Openings, all shown | 375 / 1280 | 4429 / 4385 | 667 / 720 | The same, above a list of 3599 / 3555 |
| Progress, Openings, no game | 375 / 1280 | 839 / 815 | 667 / 720 | Level card, figures and caption |
| Progress, Skills | 375 / 1280 | 993 / 973 | 667 / 720 | Passes the scan through its list, but the level card and a caption sit above it |
| Progress, Memory | 375 / 1280 | 2170 / 2234 | 667 / 720 | Three stacked panels under the level card |
| Decks | 375 / 1280 | 880 to 1099 / 920 to 1097 | 667 / 720 | Today's review, the deck list and the daily setting |
| Deck, Lines, Vienna Game | 375 / 1280 | 1843 / 2019 | 667 / 720 | One list, not marked as a list |
| Deck, Lines, Caro-Kann | 375 / 1280 | 1632 / 1776 | 667 / 720 | One list, not marked as a list |
| Settings sheet | 375 / 1280 | 1020 / 1032 | 587 / 634 | Coach, boards and pieces, then six settings |
| Settings sheet, sign-in form open | 375 / 1280 | 1266 / 1278 | 587 / 634 | The form under everything else |
| Settings sheet, sign-in refused | 375 / 1280 | 1314 / 1326 | 587 / 634 | The same, with the refusal |
| Games, Import, idle | 375 / 1280 | 681 / 720 | 667 / 720 | Two forms, by 14 px on a phone |
| Games, Import, running by months | 375 / 1280 | 821 / 777 | 667 / 720 | Two forms and the progress |
| Games, Import, running by pages | 375 / 1280 | 777 / 777 | 667 / 720 | Two forms and the progress |
| Games, Import, answer unreadable | 375 / 1280 | 777 / 755 | 667 / 720 | Two forms and the message |
| Games, Import, unknown player | 375 / 1280 | 777 / 733 | 667 / 720 | Two forms and the message |
| Explore, sheet of all 20 moves | 375 / 1280 | 1756 / 1768 | 587 / 634 | One list in three groups, not marked as a list |
| Credits, Stockfish | 375 / 1280 | 825 / 777 | 667 / 720 | Description, links and file digests |
| Credits, Artwork | 375 / 1280 | 1215 / 1119 | 667 / 720 | Five credits, not marked as a list |
| Credits, Lichess, with a sync band | 375 / 1280 | 681 / 720 | 667 / 720 | 14 px on a phone |
| Training summary, one card missed | 375 / 1280 | 674 to 748 / 720 to 748 | 667 / 720 | The result, then the missed card. The words of *Lexique* are the tallest |
| Training summary, eight cards missed | 375 / 1280 | 1200 / 1265 | 667 / 720 | Passes the scan through its list, but the result sits above it |
| Games, List, 64 games | 375 / 1280 | 6141 / 6141 | 667 / 720 | Nothing: the list is 5632 px. The scan reads 2816 px, because it counts only the rows drawn |

64 texts pass 80 characters by the gate's measure, which leaves out placeholders and the licence texts of Credits. Eleven more pass it only when the placeholders are counted, and the table under *Shorter texts* shortens them too.

## Product choices

- **Progress gets a fourth tab, *Level*, at the end.** It holds the level, the points and the streak. Rejected: keeping that card above every tab, which leaves two unlike sections on the screen. Progress still opens on *Openings*.
- **The overall figures become the first row of the opening list, *All openings*.** You read them like any other opening, with the same time-control filter. Rejected: a tab of their own, which would need a second copy of the filter.
- **Memory shows one measure at a time, picked in a drop-down like the time control of *Openings*.** Rejected: one row per deck with its three readings, because the twelve-week grid makes each row too tall to compare decks.
- **Decks splits into *Today* and *Decks*, and opens on *Today*.** *Today* holds the counts, *Start* and the new cards per day. Rejected: opening on the list, because the review is what you come back for each day.
- **Settings has three tabs, *Look*, *Pieces* and *General*.** Rejected: smaller previews, because coach, boards and pieces alone pass the height of the sheet.
- **Signing in replaces the *General* tab, with a way back.** Rejected: a second sheet over the first.
- **Import shows one site at a time, Chess.com or Lichess.** Rejected: tightening both forms, because a running import overflows by 154 px on a phone.
- **The Stockfish digests open in a text viewer.** Rejected: a list on the page, because nobody reads them on the way to the licence.
- **The training summary gets two tabs, *Result* and *To see again*, once a card is missed.** It opens on *Result*. Rejected: a smaller coach, because one missed word already overflows by 81 px and a longer list always would.
- **The Games list keeps the analysis button and the link to the ratings above it.** They are controls of the list, not a second section. Rejected: a third tab for two buttons.
- **The coach keeps his voice, in fewer words.** A figure is never dropped. The jokes that carried no figure or advice go first.

## Behaviours

Every *Video path* starts on `http://localhost:5175/`, in French, with the invented data in place. To load it, run `agent-browser --session borsouvertures eval --stdin < openings-seed.js`, then reload. The same gestures are filmed before and after, at 375 x 667 and at 1280 x 720. "Try to scroll" means one drag up on the phone and one wheel turn on the laptop.

1. **Progress, Openings.** The screen shows the title, four tabs (*Openings*, *Skills*, *Memory*, *Level*), the time control, the search and one list. Its first row is *All openings*, with the three overall figures and the shorter caption. *Show all* stays at the end of the list. Only the list scrolls. With no game, the first row holds the invitation to add games and nothing scrolls. `OpeningTrainerPage.coach.test.tsx` and `OpeningTrainerPage.stats.test.tsx` read the *Openings* and *Memory* tabs by name, so those names stay.
   *Video path:* tap *Progrès*, scroll to the end of the list, scroll back.
2. **Progress, Level.** The tab shows the level, the points to the next one, the points in all and the streak, and nothing scrolls.
   *Video path:* tap *Progrès*, tap *Niveau* (before: the card is on top of every tab), try to scroll.
3. **Progress, Skills.** The list of skills is alone under the tabs. The caption goes, because each new rating already says *provisional*.
   *Video path:* tap *Progrès*, tap *Thèmes*, scroll to the end.
4. **Progress, Memory.** A drop-down offers *Retention, last 30 days*, *Retention by week* and *Accuracy per deck*. One list of decks shows the chosen measure. Both captions go, because the rows already say *due reviews recalled* and *reviews recalled*.
   *Video path:* tap *Progrès*, tap *Mémoire*, pick *Rétention par semaine*, scroll to the last deck.
5. **Decks.** *Today* holds the two counts, *Start*, the short line when nothing is left and *New cards per day*, and does not scroll, with or without a sync band. *Decks* holds the list, marked as one list, and only it scrolls. The heading *Opening decks* moves to the second tab. `OpeningTrainerPage.test.tsx` and `OpeningTrainerPage.explorer.test.tsx` look for it, so they open that tab first.
   *Video path:* tap *M'entraîner*, tap *Decks d'ouvertures*, try to scroll, tap *Decks*, scroll the list.
6. **Deck, Lines.** The lines look the same and are marked as one list.
   *Video path:* tap *M'entraîner*, *Decks d'ouvertures*, *Decks* (after only), *Partie viennoise*, *Lignes*, then scroll to the end. The picture does not change, so the proof is the scan reading one list.
7. **Settings sheet.** *Look* holds the coach and the boards. *Pieces* holds the pieces. *General* holds the language, the Stockfish strength, the evaluation bar, the move sound, Credits and the account. No tab scrolls. The name of each control stays, and `TopBar.test.tsx` and `DeckGame.test.tsx` open the tab that holds it.
   *Video path:* tap the gear, try to scroll, tap *Pièces*, tap *Général*.
8. **Signing in.** *Sign in* replaces the *General* tab with the title, the hint, the password, the button and *Close*, which leads back to the tab. A refusal fits too. The *Sign in* of the session-expired band opens this view directly, as it does today.
   *Video path:* tap the gear, tap *Général* (after only), tap *Se connecter*, type a wrong password, send it, try to scroll.
9. **Games, Import.** A switch shows *Chess.com* or *Lichess*, and one form. The form fits when idle, while it reads and after any failure. An import goes on when the other site is shown. `GamesScreen.test.tsx` reads both *Import my games* buttons at once, so it switches site between them.
   *Video path:* tap *Parties*, *Importer*, try to scroll, tap *Lichess*.
10. **Games, before the first game.** The welcome is one short line above the same switch and form.
    *Video path:* in a browser without the invented data, tap *Parties*.
11. **Explore, all the moves.** The sheet looks the same, headings included, and is marked as one list.
    *Video path:* tap *M'entraîner*, *Explorer*, the row *1. e4*, the row *1... c5*, then *Tous les coups*, and scroll to the end. The proof is the scan reading one list.
12. **Credits, Stockfish.** The page shows the version, the licence, the description, the two links and a button *SHA-256 of the distributed files*. That button opens a sheet marked `data-text-viewer`, with the digests and the way out, and nothing else. The page fits, with a sync band too.
    *Video path:* tap the gear, *Général* (after only), *Crédits*, *Stockfish*, try to scroll, tap the button.
13. **Credits, Artwork.** The five credits are marked as one list, and only it scrolls.
    *Video path:* tap the gear, *Général* (after only), *Crédits*, *Dessins*, scroll to the end.
14. **Credits, Lichess, with a sync band.** The gaps tighten at 720 px high or less, through the `short:` variant, until the page fits at 375 x 667.
    *Video path:* with the session-expired band showing, tap the gear, *Général* (after only), *Crédits*, try to scroll.
15. **Training summary.** With nothing missed, the screen stays as it is. With a missed card, two tabs appear, *Result* and *To see again*. *Result* holds the coach, the three figures, the dots and the goal, and nothing scrolls. *To see again* holds the missed cards, and only that list scrolls. *Done* and *Again* stay at the bottom of both.
    *Video path:* start *Lexique*, answer to the end with one mistake, try to scroll, tap *À revoir* (after only). `session.js` plays the whole session, with `__SK__` set to `words`, `__MISS__` to 1 and `__STOP__` to `false`.
16. **The automatic check reads the Games list whole.** The scan in `scripts/hooks/checks/screen-fits.core.ts` counts the full height of a list that draws only its visible rows, and stays silent on this screen.
    *Video path:* tap *Parties*, scroll. The picture does not change.
17. **Shorter texts.** Each text below reads as written here, in both languages. Every figure and placeholder is kept. `progress.skills.caption`, `stats.retention.caption` and `stats.accuracy.caption` are deleted. Every wording is at most 80 characters by the gate's measure. Some can pass 80 on screen, once a name, a move or a figure is in place.
    *Video path:* tap *Progrès* and read the first row, then *Parties*, an analysed game, and read the sentence of the blunder.

| Key | Today, EN / FR | English | French |
| --- | --- | --- | --- |
| `account.dialog-hint` | 83 / 102 | Only the owner's account syncs. Everyone else keeps progress in this browser. | `Seul le compte du propriétaire se synchronise. Sinon, tout reste ici.` |
| `today.nothing-left` | 77 / 92 | Nothing left for today. Open a deck to review it ahead. | `Plus rien pour aujourd'hui. Ouvre un deck pour le revoir en avance.` |
| `decks.nothing-to-review` | 63 / 86 | No card of this deck is due, and today's new cards are used up. | `Rien à revoir dans ce deck, et plus de nouvelle carte aujourd'hui.` |
| `puzzles.reflex.checks.found` | 73 / 85 | Your checks: {{found}}. Look at them first: they leave the fewest replies. | `Tes échecs : {{found}}. À voir en premier : ils laissent peu de réponses.` |
| `puzzles.reflex.captures.found` | 72 / 75 | Your captures: {{found}}. Every capture counts, even a bad one. | `Tes prises : {{found}}. Chaque prise compte, même une mauvaise.` |
| `puzzles.reflex.danger.found` | 90 / 99 | In danger: {{found}}. Undefended, or a cheaper piece can take them. | `En danger : {{found}}. Sans défense, ou prenables par moins cher.` |
| `puzzles.reflex.danger.none` | 90 / 112 | Nothing is in danger: all is defended, and no cheaper piece attacks. | `Rien n'est en danger : tout est défendu, et rien de moins cher n'attaque.` |
| `puzzles.theme.mateIn1` | 90 / 97 | Mate in one. Try every check and see if the king has a square left. | `Mat en un coup. Essaie chaque échec : reste-t-il une case au roi ?` |
| `puzzles.theme.mateIn2` | 92 / 89 | Mate in two. Find the check that leaves one reply, then the mate after it. | `Mat en deux coups. Trouve l'échec qui ne laisse qu'une réponse, puis le mat.` |
| `puzzles.theme.mateIn3` | 105 / 102 | Mate in three. Check after check, take squares away until none is left. | `Mat en trois coups. Échec après échec, enlève au roi toutes ses cases.` |
| `puzzles.theme.backRankMate` | 101 / 118 | Mate on the back rank. Its own pawns lock the king in: check on the last row. | `Mat du couloir. Ses pions enferment le roi : échec sur la dernière rangée.` |
| `puzzles.theme.smotheredMate` | 100 / 113 | Smothered mate. Its own pieces surround the king: one knight check ends it. | `Mat à l'étouffée. Ses pièces entourent le roi : un échec de cavalier suffit.` |
| `puzzles.theme.fork` | 98 / 106 | A fork. Find the square from which one piece attacks two targets. | `Une fourchette. Cherche la case d'où une pièce attaque deux cibles.` |
| `puzzles.theme.pin` | 122 / 139 | A pin. A piece that shields its king or queen is stuck: attack it again. | `Un clouage. Une pièce qui couvre son roi ou sa dame est coincée : attaque-la.` |
| `puzzles.theme.skewer` | 89 / 108 | A skewer. Attack the big piece: when it moves, take the one behind it. | `Une enfilade. Attaque la grosse pièce : elle s'écarte, prends celle derrière.` |
| `puzzles.theme.discoveredAttack` | 106 / 118 | A discovered attack. Move the front piece with a threat: the one behind attacks. | `Une découverte. Bouge la pièce de devant : celle de derrière attaque aussi.` |
| `puzzles.theme.discoveredCheck` | 116 / 119 | A discovered check. The king must reply, so the moving piece goes anywhere. | `Un échec à la découverte. Le roi doit répondre : ta pièce va où elle veut.` |
| `puzzles.theme.doubleCheck` | 106 / 120 | A double check. Nothing can stop two checks at once: the king has to move. | `Un échec double. Rien n'arrête deux échecs à la fois : le roi doit bouger.` |
| `puzzles.theme.hangingPiece` | 108 / 110 | A piece left undefended. See what the last move stopped protecting, take it. | `Une pièce sans défense. Vois ce que son dernier coup ne garde plus, prends-le.` |
| `puzzles.theme.trappedPiece` | 102 / 115 | A trapped piece. It has no safe square left: attack it and it is yours. | `Une pièce enfermée. Elle n'a plus de case sûre : attaque-la, elle est à toi.` |
| `puzzles.theme.deflection` | 83 / 88 | A deflection. Find the piece that guards something and force it to leave. | `Une déviation. Trouve la pièce qui garde quelque chose et force-la à partir.` |
| `puzzles.theme.attraction` | 95 / 101 | An attraction. Give something up to pull a piece onto a square you can hit. | `Une attraction. Donne du matériel pour attirer une pièce là où tu frappes.` |
| `puzzles.theme.capturingDefender` | 85 / 96 | Taking the defender. If only one piece defends your target, remove it first. | `La prise du défenseur. Un seul défenseur ? Enlève-le d'abord.` |
| `puzzles.theme.interference` | 92 / 101 | An interference. Put a piece between two others: one stops defending the other. | `Une interception. Glisse une pièce entre deux autres : la défense est coupée.` |
| `puzzles.theme.intermezzo` | 92 / 101 | An in-between move. Before taking back, look for a check or a bigger threat. | `Un coup intermédiaire. Avant de reprendre, cherche un échec ou une menace.` |
| `puzzles.theme.xRayAttack` | 110 / 119 | An attack through a piece. Your line still counts behind the piece in its way. | `Une attaque à travers une pièce. Ta ligne compte encore derrière elle.` |
| `puzzles.theme.clearance` | 108 / 112 | A clearance. Your own piece is in the way: move it with a threat. | `Un dégagement. Ta propre pièce te gêne : bouge-la avec une menace.` |
| `puzzles.theme.sacrifice` | 110 / 123 | A sacrifice. It works when every reply is forced: count to the end first. | `Un sacrifice. Il vaut le coup si tout est forcé : calcule jusqu'au bout.` |
| `puzzles.theme.quietMove` | 100 / 103 | A quiet move. No check, no capture: find the threat nobody can stop. | `Un coup calme. Ni échec ni prise : cherche la menace impossible à arrêter.` |
| `puzzles.theme.defensiveMove` | 98 / 105 | A defensive move. See what he threatens, then find the move that answers it all. | `Un coup de défense. Vois ce qu'il menace, puis trouve le coup qui pare tout.` |
| `puzzles.theme.advancedPawn` | 124 / 136 | A far advanced pawn. It ties pieces down: push it or clear its way. | `Un pion très avancé. Il occupe les pièces adverses : pousse-le ou dégage-le.` |
| `puzzles.theme.zugzwang` | 105 / 118 | Every move loses. Find the waiting move that leaves him only bad ones. | `Tous les coups perdent. Trouve le coup d'attente qui ne lui laisse rien de bon.` |
| `puzzles.theme.promotion` | 92 / 99 | A pawn that becomes a queen. Count its moves, then remove what stops it. | `Un pion qui devient dame. Compte ses coups, puis enlève ce qui l'arrête.` |
| `puzzles.theme.pawnEndgame` | 111 / 112 | A pawn ending. King forward first, then count exactly who queens. | `Une finale de pions. Avance d'abord ton roi, puis compte qui fait dame.` |
| `puzzles.theme.rookEndgame` | 116 / 122 | A rook ending. Keep it active: behind the pawns, or cutting the king off. | `Une finale de tours. Garde-la active : derrière les pions ou face au roi.` |
| `puzzles.theme.bishopEndgame` | 122 / 130 | A bishop ending. Put your king and pawns on the colour his bishop cannot see. | `Une finale de fous. Mets roi et pions sur la couleur que son fou ne voit pas.` |
| `puzzles.theme.knightEndgame` | 115 / 138 | A knight ending. It is slow against an edge pawn: look for that, and for forks. | `Une finale de cavaliers. Lents face au pion du bord. Cherche les fourchettes.` |
| `puzzles.theme.queenEndgame` | 117 / 132 | A queen ending. See every check first, his too, above all those that attack. | `Finale de dames. Vois les échecs, les siens aussi, surtout ceux qui attaquent.` |
| `puzzles.theme.queenRookEndgame` | 112 / 112 | Queens and rooks. Both kings are exposed: the first strong check often wins. | `Dames et tours. Les rois sont à découvert : le premier échec fort gagne souvent.` |
| `coach.advice.flame-at-risk.first_one` | 69 / 63 | Your flame is at {{days}}. It needs {{count}} more point tonight. Shall we? | `Ta flamme est à {{days}}. Il lui manque {{count}} point ce soir. On y va ?` |
| `coach.advice.flame-at-risk.first_other` | 70 / 64 | Your flame is at {{days}}. It needs {{count}} more points tonight. Shall we? | `Ta flamme est à {{days}}. Il lui manque {{count}} points ce soir. On y va ?` |
| `coach.advice.blunders-waiting.third_other` | 61 / 73 | Nothing teaches like your own mistakes. I kept {{count}} warm. | `Rien n'apprend mieux que tes erreurs. J'en ai gardé {{count}} au chaud.` |
| `coach.advice.training-ahead.first` | 77 / 80 | {{opening}}: you know it here, but your games lag. See where they turn. | `{{opening}} : tu connais, mais tes parties suivent mal. Vois où ça tourne.` |
| `coach.advice.training-ahead.second` | 72 / 72 | {{opening}}: {{gap}} points better here than in your games. Let us see why. | `{{opening}} : {{gap}} points de plus ici que dans tes parties. Voyons pourquoi.` |
| `coach.advice.games-ahead.second` | 65 / 73 | {{opening}}: you play it {{gap}} points better than you know it. Theory time. | `{{opening}} : tu joues ça {{gap}} points mieux que tu ne le connais. Théorie !` |
| `coach.advice.gap-closed.first` | 72 / 73 | {{opening}}: your games caught up with your training. That is work. | `{{opening}} : tes parties ont rejoint ton entraînement. C'est ça, le travail.` |
| `coach.advice.timeouts-in-good-positions.first` | 82 / 95 | {{figure}} games lost on time, no decisive blunder. The clock beat you. | `{{figure}} parties perdues au temps, sans gaffe décisive. La pendule t'a battu.` |
| `coach.advice.timeouts-in-good-positions.second` | 92 / 89 | {{figure}} games lost on time, no decisive blunder. Play good, not perfect. | `{{figure}} parties perdues au temps, sans gaffe décisive. Joue bien, pas parfait.` |
| `coach.advice.many-timeouts.first` | 81 / 90 | {{figure}} of your last {{total}} rapid and blitz games lost on time. Keep a minute. | `{{figure}} de tes {{total}} dernières rapides et blitz perdues au temps. Garde une minute.` |
| `coach.advice.many-timeouts.second` | 86 / 101 | The clock took {{figure}} of your last {{total}} rapid and blitz games. Do quick problems. | `La pendule t'a pris {{figure}} de tes {{total}} dernières rapides et blitz. Fais des problèmes.` |
| `coach.advice.hasty-blunders.first` | 94 / 100 | {{figure}}% of your blunders come in under five seconds, with time left. Look first. | `{{figure}} % de tes gaffes partent en moins de cinq secondes, sans urgence. Regarde.` |
| `coach.advice.hasty-blunders.second` | 83 / 96 | You had time, yet {{figure}}% of your blunders left in five seconds. Sit on your hands. | `Tu avais le temps, et {{figure}} % de tes gaffes partent en cinq secondes. Ralentis.` |
| `coach.advice.slow-start.first` | 87 / 92 | {{figure}}% of your time goes on the first fifteen moves. Learn the opening. | `{{figure}} % de ton temps part dans les quinze premiers coups. Apprends l'ouverture.` |
| `coach.advice.slow-start.second` | 78 / 83 | After fifteen moves, {{figure}}% of your clock is gone. Let us fix the start. | `Après quinze coups, {{figure}} % de ta pendule est partie. On règle le début.` |
| `coach.advice.weak-skill.first` | 49 / 66 | Today: $t(coach.skill.{{skill}}). It is {{gap}} points behind the rest. | `Aujourd'hui : $t(coach.skill.{{skill}}). {{gap}} points de retard sur le reste.` |
| `coach.advice.weak-skill.second` | 65 / 73 | Ten minutes on $t(coach.skill.{{skill}}). The easy points are there. | `Dix minutes sur $t(coach.skill.{{skill}}). Les points faciles sont là.` |
| `progress.openings.edge-caption` | 109 / 110 | In games, +50 means you play 50 points above your own rating. | `En partie, +50 veut dire 50 points au-dessus de ton classement.` |
| `games.blunder.cost.win-to-smaller-win` | 101 / 116 | You played {{played}}, {{better}} was better. Still ahead, but {{before}}% became {{after}}%. | `Tu as joué {{playedInFrench}}, {{betterInFrench}} était meilleur. Encore devant, mais {{before}} % devient {{after}} %.` |
| `games.blunder.cost.win-to-even` | 113 / 125 | You played {{played}}, {{better}} kept you ahead. Lead gone: {{before}}% to {{after}}%. | `Tu as joué {{playedInFrench}}, {{betterInFrench}} te gardait devant. Avance rendue : {{before}} % à {{after}} %.` |
| `games.blunder.cost.win-to-loss` | 129 / 145 | You played {{played}}, {{better}} kept you ahead. Now he leads: {{before}}% to {{after}}%. | `Tu as joué {{playedInFrench}}, {{betterInFrench}} te gardait devant. Il mène : {{before}} % à {{after}} %.` |
| `games.blunder.cost.even-to-worse` | 124 / 153 | You played {{played}}, {{better}} kept it even. It got harder: {{before}}% to {{after}}%. | `Tu as joué {{playedInFrench}}, {{betterInFrench}} gardait l'égalité. Plus dur : {{before}} % à {{after}} %.` |
| `games.blunder.cost.even-to-loss` | 119 / 138 | You played {{played}}, {{better}} kept it even. Almost lost: {{before}}% to {{after}}%. | `Tu as joué {{playedInFrench}}, {{betterInFrench}} gardait l'égalité. Presque perdu : {{before}} % à {{after}} %.` |
| `games.blunder.cost.worse-to-loss` | 140 / 158 | You played {{played}}, {{better}} kept you in it. Little hope left: {{before}}% to {{after}}%. | `Tu as joué {{playedInFrench}}, {{betterInFrench}} te laissait en jeu. Peu d'espoir : {{before}} % à {{after}} %.` |
| `games.welcome` | 145 / 154 | Show me your games: replay your costliest moves. They stay on this device. | `Montre-moi tes parties : rejoue tes coups les plus chers. Tout reste ici.` |
| `games.import.running.pages` | 77 / 99 | From the newest to the oldest. You can keep training. | `De la plus récente à la plus ancienne. Tu peux continuer à t'entraîner.` |
| `games.import.outcome.nothing` | 86 / 99 | No game under this name. Variants and games against the computer do not count. | `Aucune partie à ce nom. Variantes et parties contre l'ordinateur exclues.` |
| `games.import.outcome.refused` | 62 / 73 | {{site}} asks for a break. What was read is kept. Try again in an hour. | `{{site}} demande une pause. Ce qui est lu est gardé. Réessaie dans une heure.` |
| `games.import.outcome.unreadable` | 74 / 85 | {{site}} sent an answer I cannot read. What was read is kept. Try later. | `Réponse de {{site}} illisible. Ce qui est lu est gardé. Réessaie plus tard.` |
| `drills.vision.color.explanation.dark` | 72 / 87 | {{square}} is dark. {{letter}} is column {{file}}, {{file}} + {{rank}} = {{total}}. Even is dark. | `{{square}} est foncée. {{letter}} est la colonne {{file}}, {{file}} + {{rank}} = {{total}}. Pair : foncée.` |
| `drills.vision.color.explanation.light` | 73 / 89 | {{square}} is light. {{letter}} is column {{file}}, {{file}} + {{rank}} = {{total}}. Odd is light. | `{{square}} est claire. {{letter}} est la colonne {{file}}, {{file}} + {{rank}} = {{total}}. Impair : claire.` |
| `drills.vision.knight-move.explanation` | 78 / 107 | Columns: {{files}}. Rows: {{ranks}}. A knight needs 2 of one and 1 of the other. | `Colonnes : {{files}}. Rangées : {{ranks}}. Un cavalier fait 2 d'un côté, 1 de l'autre.` |
| `drills.vision.bishop-move.explanation` | 74 / 87 | Columns: {{files}}. Rows: {{ranks}}. A bishop needs the same number of both. | `Colonnes : {{files}}. Rangées : {{ranks}}. Un fou en traverse autant des deux.` |
| `looks.credits.tournament.description` | 107 / 110 | Tournament and Campfire pieces by Maxime Chupin. Campfire colours changed. | `Pièces Tournoi et La Veillée de Maxime Chupin. Couleurs de La Veillée changées.` |

`DESIGN.md` describes the settings sheet, the credits and the fold rule, so the same change updates those lines.

## Out of scope

These screens already conform at both sizes and keep their layout.

- Coach, with games, without any, and once the goal is reached, and Train. Both with a sync band too.
- A training session in the nine skills, asked and answered, on 24 to 45 cards each. Its goal screen and its empty screen.
- A review session, on all 546 cards at 375 px wide and on one card at 1280 px, and its summary.
- A deck's *Review* and *Play* tabs, an opened line, a game against Stockfish at its start, and *My lines*.
- Explore, and its sheet of moves at the starting position.
- A game of the reader, analysed or not, or missing.
- Credits, Wikipedia. The two load failures, of the decks and of a training.
- The ideas of the cards, up to 245 characters. They are lesson content, cut to three lines, and *Read all* opens the text alone. None of those sheets scrolls.
- The licence texts of Credits, which the length gate already accepts.

Not reached, so not claimed: the band that says progress is not kept, the late and failed states of Stockfish in a deck game, and the conflict notice of Explore.

## Questions

None. Nothing here removes data or an action.
