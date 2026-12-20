# Vocabulary — archipel

`archipel` is an original island-settling and trading board game, played
by friends on their phones. It is free and has no ads. A game is classic
(turn by turn) or rush (real time), with optional sea and city expansions,
and bots can fill any seat.

This file names the things the application talks about. Use these words in
identifiers, file names, commit messages and specs. The French name is
what a French player reads on the screen. The English word is the one code
uses. The names were decided in
[the spec](../../docs/features/archipel/core-game/spec/spec.md), which
takes the genre's usual words and invents none.

The rules each term holds, and the tests that hold them, sit beside the
code in the `INVARIANTS.md` its `Invariants:` line names. No term has one
yet, because no rule is written yet. The repository's own words are in
[`docs/VOCABULARY.md`](../../docs/VOCABULARY.md).

## Settlement

A player's first building on a corner of the board, called a Colonie in
French. It is worth one point and collects from the tiles around its
corner.

Lives in: `site/src/i18n/`

Often confused with **city**. A city replaces a settlement on the same
corner.

## City

A settlement upgraded in place, called a Ville in French. It is worth two
points and collects twice from the tiles around its corner.

Lives in: `site/src/i18n/`

## Road

A piece on an edge of the board, called a Route in French. Roads link a
player's buildings, and the longest unbroken chain earns an award.

Lives in: `site/src/i18n/`

## Development card

A card a player buys from the deck, called a Carte de développement in
French. It is hidden from the other players until it is played.

Lives in: `site/src/i18n/`

Often confused with a progress card of the city expansion, which replaces
the development cards in a game that turns that expansion on.

## Blocker

The piece that stops a tile from producing, called le Voleur in French and
the robber on the English screen. A roll of 7 moves it, and whoever moves it
steals one card from a player beside it. Code calls it the blocker.

Lives in: `site/src/i18n/`

## Knight

The defender, called Chevalier in French. In the base game it is the
development card that moves the blocker, and the player who has played
the most holds the largest army award. The defenders of the city
expansion take the same French name.

Lives in: `site/src/i18n/`

## Words we do not use

Hameau, Bourg, Chemin, Almanach, La Brume, Vigie, Haute Mer and Remparts et
Vigies were working names, dropped by the operator on 2026-12-19.
