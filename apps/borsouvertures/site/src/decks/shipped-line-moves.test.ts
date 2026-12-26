import { expect, it } from 'vitest';
import { buildDecksDocument } from '../../../scripts/decks/deck-build.core';
import {
  DECK_CONTENT_ROOTS,
  readDeckBuildInput,
} from '../../../scripts/decks/deck-folders.adapter';
import { buildMoveCardFinder, listLineMoves } from './line-moves.core';

// @FollowsBlueprint test-pure-unit
it('ties every reader move of every shipped line to a card that asks that move', () => {
  const build = buildDecksDocument(readDeckBuildInput(DECK_CONTENT_ROOTS));
  if (!build.ok) throw new Error(build.problems.join('\n'));
  const { decks } = build.document;
  const findMoveCard = buildMoveCardFinder(decks);
  const moveByCard = new Map(
    decks
      .flatMap((deck) => deck.cards)
      .filter((card) => card.kind === 'move')
      .map((card) => [card.cardId, card.bookMoveUci]),
  );
  const untied = decks.flatMap((deck) =>
    deck.lines.flatMap((line) =>
      listLineMoves(deck, line, findMoveCard)
        .filter((move) => move.mover === deck.side)
        .filter((move) => move.cardId === null || moveByCard.get(move.cardId) !== move.uci)
        .map((move) => `${deck.id}: ${line.name}: ${move.notation}`),
    ),
  );
  expect(moveByCard.size).toBeGreaterThan(0);
  expect(untied).toEqual([]);
});
