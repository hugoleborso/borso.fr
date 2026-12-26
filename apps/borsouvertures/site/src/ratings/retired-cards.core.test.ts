import { describe, expect, it } from 'vitest';
import endgameEntries from '../../../content/training/endgames.json';
import patternEntries from '../../../content/training/patterns.json';
import strategyEntries from '../../../content/training/strategy.json';
import wordEntries from '../../../content/training/words.json';
import { countStreakDays } from '@/review/streak.core';
import { buildReviewEvent } from '@/review/review.test-utils';
import { projectPoints } from './points.core';
import { RETIRED_CARD_RATINGS } from './retired-cards.core';
import { projectSkillRatings } from './training-rating.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');
const EVENTS = [...RETIRED_CARD_RATINGS.keys()].map((cardId, index) =>
  buildReviewEvent(index + 1, cardId, '2026-03-19T08:00:00.000Z', 'recalled'),
);
const CONTENT_CARD_IDS = [
  ...endgameEntries.map((entry) => `endgame:${entry.id}`),
  ...patternEntries.map((entry) => `pattern:${entry.id}`),
  ...strategyEntries.map((entry) => `strategy:${entry.id}`),
  ...wordEntries.map((entry) => `word:${entry.id}`),
];

// @FollowsBlueprint test-pure-unit
describe('RETIRED_CARD_RATINGS', () => {
  it('keeps the points, the streak and the rating a card gave before it left', () => {
    const withContent = projectPoints(EVENTS, RETIRED_CARD_RATINGS, NOW).total;
    expect(projectPoints(EVENTS, new Map(), NOW).total).toBe(withContent);
    expect(withContent).toBe(111);
    expect(countStreakDays(EVENTS, new Map(), [], '2026-03-20', NOW)).toBe(1);
    expect(projectSkillRatings(EVENTS, new Map(), NOW).get('strategy')).toEqual({
      rating: 1347,
      answerCount: 6,
    });
  });

  it('lists no card the content still holds', () => {
    expect(CONTENT_CARD_IDS.filter((cardId) => RETIRED_CARD_RATINGS.has(cardId))).toEqual([]);
  });

  it('rates every card ever shipped, so a line may join this snapshot and never leave it', () => {
    const ratedIds = [...CONTENT_CARD_IDS, ...RETIRED_CARD_RATINGS.keys()].toSorted();
    expect(ratedIds.join('\n')).toMatchInlineSnapshot(`
      "endgame:active-king-centre
      endgame:active-king-goes-forward
      endgame:approach-the-mutual-zugzwang
      endgame:avoid-the-rook-skewer
      endgame:back-rank-defence-bishop-pawn
      endgame:back-rank-defence-knight-pawn
      endgame:cut-the-king-off
      endgame:defend-against-king-and-pawn
      endgame:distant-opposition
      endgame:escort-the-pawn-from-the-side
      endgame:give-the-knight-for-the-right-pawn
      endgame:hold-the-front-of-the-pawn
      endgame:inside-the-square
      endgame:keep-the-king-out-of-the-corner
      endgame:key-squares-of-the-e2-pawn
      endgame:lone-king-stops-the-pawn
      endgame:lucena-build-a-bridge
      endgame:mutual-zugzwang
      endgame:opposite-bishops-blockade
      endgame:opposite-bishops-two-pawns
      endgame:opposition-black-to-move
      endgame:opposition-white-to-move
      endgame:outflank-the-king
      endgame:outside-the-square
      endgame:philidor-go-behind
      endgame:philidor-third-rank
      endgame:promote-to-a-knight
      endgame:promote-to-a-rook
      endgame:queen-against-bishop-pawn
      endgame:queen-against-centre-pawn
      endgame:queen-against-rook-pawn
      endgame:queen-mate-first-steps
      endgame:queen-stalemate-trap
      endgame:regain-the-opposition
      endgame:retreat-straight-back
      endgame:right-coloured-bishop
      endgame:rook-behind-the-passed-pawn
      endgame:rook-mate-in-one
      endgame:rook-mate-in-two
      endgame:rook-mate-king-move
      endgame:rook-pawn-corner
      endgame:rook-pawn-key-square
      endgame:rook-stuck-in-front
      endgame:run-out-of-the-square
      endgame:saavedra-finish
      endgame:shut-the-king-in
      endgame:step-into-opposition
      endgame:stop-the-pawn-with-the-queen
      endgame:take-the-opposition
      endgame:trade-into-a-won-pawn-ending
      endgame:trade-rooks-with-the-opposition
      endgame:two-bishops-final-mate
      endgame:two-bishops-first-steps
      endgame:two-goals-at-once
      endgame:wrong-coloured-bishop
      pattern:advanced-d-pawn
      pattern:backward-pawn
      pattern:bad-bishop
      pattern:benoni
      pattern:bishop-pair
      pattern:broad-centre
      pattern:broken-castle
      pattern:carlsbad
      pattern:closed-centre
      pattern:doubled-pawns
      pattern:fianchettoed-king
      pattern:half-open-f-file
      pattern:hanging-pawns
      pattern:hedgehog
      pattern:isolated-queen-pawn
      pattern:king-in-centre
      pattern:maroczy-bind
      pattern:open-centre
      pattern:open-file
      pattern:opposite-bishops
      pattern:opposite-castling
      pattern:outpost
      pattern:passed-pawn
      pattern:queenside-majority
      pattern:stonewall
      pattern:symmetrical-pawns
      strategy:active-rook-not-passive
      strategy:albin-trade-fianchetto-bishop
      strategy:albin-undermine-b4
      strategy:alekhine-build-behind-the-pawn
      strategy:attack-the-backward-pawn
      strategy:benoni-knight-to-c4
      strategy:benoni-stop-his-expansion
      strategy:capablanca-active-king
      strategy:capablanca-extra-piece
      strategy:caro-kann-build-the-chain
      strategy:caro-kann-save-the-bishop
      strategy:dragon-answer-in-the-centre
      strategy:dragon-block-the-h-pawn
      strategy:dragon-trade-the-guard
      strategy:fischer-trade-dark-bishops
      strategy:french-blockade-d4
      strategy:french-hit-the-base-of-the-chain
      strategy:french-hit-the-head-of-the-chain
      strategy:french-pieces-in-the-centre
      strategy:french-trade-the-bad-bishop
      strategy:grand-prix-close-the-centre
      strategy:grand-prix-double-his-pawns
      strategy:grand-prix-pin-the-defender
      strategy:isolated-pawn-breakthrough
      strategy:isolated-pawn-open-the-f-file
      strategy:italian-break-the-centre
      strategy:italian-take-the-centre-pawn
      strategy:karpov-knight-steps-back
      strategy:king-before-pawns
      strategy:king-stuck-in-the-centre
      strategy:knight-enters-on-weak-squares
      strategy:london-free-the-c8-bishop
      strategy:opposite-bishops-a-pawn-down
      strategy:outpost-against-a-weak-wing
      strategy:push-before-the-blockade
      strategy:rook-behind-the-passed-pawn
      strategy:rooks-need-an-open-file
      strategy:ruy-lopez-build-the-centre
      strategy:ruy-lopez-keep-the-bishop
      strategy:save-your-pawn-structure
      strategy:scandinavian-answer-the-discovery
      strategy:scandinavian-give-the-bishop
      strategy:scandinavian-trade-e5-knight
      strategy:sicilian-race-on-the-queenside
      strategy:smyslov-remove-d5-guard
      strategy:steinitz-clear-the-square
      strategy:support-the-passed-pawn
      strategy:trade-queens-a-pawn-up
      strategy:vienna-castle-before-pawn-grab
      strategy:vienna-gambit-chase-the-knight
      strategy:vienna-lock-the-bishop
      strategy:vienna-trade-c5-bishop
      word:absolute-pin
      word:back-rank-mate
      word:backward-pawn
      word:bad-bishop
      word:battery
      word:bishop-pair
      word:blockade
      word:blunder
      word:candidate-move
      word:castling
      word:centralisation
      word:clearance
      word:combination
      word:compensation
      word:connected-pawns
      word:counterplay
      word:cutting-off
      word:decoy
      word:deflection
      word:desperado
      word:development
      word:discovered-attack
      word:discovered-check
      word:double-attack
      word:double-check
      word:doubled-pawns
      word:draw-offer
      word:en-passant
      word:fianchetto
      word:fifty-move-rule
      word:flag-fall
      word:fork
      word:fortress
      word:gambit
      word:greek-gift
      word:half-open-file
      word:hanging-pawns
      word:hanging-piece
      word:inaccuracy
      word:increment
      word:initiative
      word:insufficient-material
      word:interference
      word:isolani
      word:jadoube
      word:key-squares
      word:lucena
      word:luft
      word:main-line
      word:mating-net
      word:minority-attack
      word:novelty
      word:open-file
      word:opposite-bishops
      word:opposition
      word:outflanking
      word:outpost
      word:outside-passed-pawn
      word:overload
      word:passed-pawn
      word:pawn-break
      word:pawn-chain
      word:pawn-island
      word:pawn-majority
      word:pawn-storm
      word:perpetual-check
      word:philidor
      word:pin
      word:plan
      word:premove
      word:promotion
      word:prophylaxis
      word:protected-passed-pawn
      word:quiet-move
      word:relative-pin
      word:removing-the-defender
      word:repertoire
      word:resignation
      word:rook-lift
      word:sacrifice
      word:scholars-mate
      word:seventh-rank
      word:side-to-move
      word:simplification
      word:skewer
      word:smothered-mate
      word:space
      word:square-of-the-pawn
      word:stalemate
      word:tempo
      word:the-exchange
      word:theory
      word:threefold-repetition
      word:time-control
      word:time-trouble
      word:touch-move
      word:transposition
      word:trap
      word:trapped-piece
      word:triangulation
      word:underpromotion
      word:weak-square
      word:windmill
      word:wrong-bishop
      word:x-ray
      word:zugzwang
      word:zwischenzug"
    `);
  });
});
