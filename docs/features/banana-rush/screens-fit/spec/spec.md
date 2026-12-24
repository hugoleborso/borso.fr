# Banana Rush says nothing twice

## Goal

A player of Banana Rush reads only what helps them play. The rules are the *Product invariants* of `docs/standards/05-frontend-architecture.md`.

Every screen already fits, so this spec deletes two texts, sizes the header for a thumb and removes three controls that can only be refused. It changes no other layout, no API, no data and no action.

## Measured today

Measured on 2026-12-23 on the local dev server, in French, with eight players (the most the rules allow), names of 16 characters (the longest the form takes) and games played to their end. 24 screens and states were measured at 375 x 667 and 1280 x 720. The app hides what overflows, so the measure also compared the lowest edge of each list with the block under it.

No screen scrolls and nothing is hidden. The tightest one is the bid with the last round shown and an error from the server. Its list ends at 625 px of the 655 available on the phone.

| Screen | Text | Why the reader loses nothing |
|---|---|---|
| Home | « Mise en secret. Rafle la caisse. Paie la taxe. » | « Comment on joue » says it, one tap below |
| End of the game | « Partie terminée » | « Constantin-Alexi gagne la partie » or « Égalité au sommet » follows it |

Four French rules and four English ones pass 80 characters, up to 111. They are read on purpose in « Comment on joue », a screen that holds the rules and the way back. It fits without scrolling. The operator allowed such a text on 2026-12-23, so they stay.

## Behaviours

In each *Video path* the site is `http://localhost:5177`. `<finished>` is the code the fill script `seed.mjs` writes in `state.json`.

1. **Home goes from the name to the buttons.** The line under « Banana Rush » is deleted, with its key `tagline` in both languages. No test reads it.
   *Video path*: `/`, tap « Comment on joue », tap « Retour ».

2. **The end of the game starts with the winner.** « Partie terminée » is deleted, with its key `final.title` in both languages. The monkey and the sentence that names the winner stay. No test reads it.
   *Video path*: `/partie/<finished>`, tap « Récap », tap « Retour aux scores ».

3. **The small buttons are made for a thumb.** The « Banana Rush » link, each language button and the six quick bids are at least 44 px high and wide. The page still does not scroll at either size.
   *Video path*: `/`, tap « EN », tap « FR », then `/partie/<second>` in the browser of a player.

4. **A spectator reads the end of the game.** A reader without a seat sees no « Rejouer », because it is always refused. « Récap » and « Accueil » stay.
   *Video path*: `/partie/<finished>` in a browser that holds no seat, tap « Récap », tap « Retour aux scores ».

5. **A spectator watches a round.** A reader without a seat sees no bid pad, because every bid is refused. They see the players and the state of the round.
   *Video path*: `/partie/<second>` in a browser that holds no seat, try to scroll.

6. **A full table says so at once.** When every seat is taken, the sentence that today answers the submit takes the place of the form, with the way home.
   *Video path*: `/partie/<lobby>` in a browser that holds no seat, tap the way home.

## Product choices

- **The home line goes.** A new player sees the monkeys, the name and three buttons, and learns the game in « Comment on joue ». Rejected: keeping it as a slogan. It informs nobody who already plays.
- **« On attend les autres singes… » stays.** You read it after your bid. Without it, nothing says that the round waits for the others. Rejected: relying on the sleeping monkeys alone.
- **The address under « Copier le lien » stays.** You can still read the link when the phone refuses the copy. Rejected: deleting it because the code shows above.

## Out of scope

Every other screen conforms and does not change: the creation of a game, joining (with free seats or without a name), the waiting room, the layout of the bid, the wait, the result of a round, the recap and a missing game.

Names of 16 characters are cut with « … » beside the bananas on the phone.

Listening to a spoken bid was not reached, because it needs a microphone. It only changes the label of one button. Loading and the crash screen were read in the code only.

## Questions

None. No behaviour removes data or an action.
