import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { describe, expect, it } from 'vitest';
import endgameEntries from '../../../content/training/endgames.json';
import patternEntries from '../../../content/training/patterns.json';
import strategyEntries from '../../../content/training/strategy.json';
import wordEntries from '../../../content/training/words.json';
import { readShippedOpenings } from '@/openings-lookup/openings.test-utils';
import { countStreakDays } from '@/review/streak.core';
import { buildReviewEvent } from '@/review/review.test-utils';
import { selectSessionCards } from '@/training/session-selection.core';
import { listBlindfoldCards } from '@/training/vision/blindfold-cards.core';
import { projectPoints } from './points.core';
import { RETIRED_CARD_RATINGS } from './retired-cards.core';
import { projectSkillRatings } from './training-rating.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');
const RETIRED_IDS = [...RETIRED_CARD_RATINGS.keys()];

function answerAll(cardIds: readonly CardId[]): ReviewEvent[] {
  return cardIds.map((cardId, index) =>
    buildReviewEvent(index + 1, cardId, '2026-03-19T08:00:00.000Z', 'recalled'),
  );
}

const EVENTS = answerAll(RETIRED_IDS.filter((cardId) => cardId.startsWith('strategy:')));
const VISION_EVENTS = answerAll(RETIRED_IDS.filter((cardId) => cardId.startsWith('vision:')));
const BLINDFOLD_CARDS = listBlindfoldCards(readShippedOpenings());
const CONTENT_CARD_IDS = [
  ...endgameEntries.map((entry) => `endgame:${entry.id}`),
  ...patternEntries.map((entry) => `pattern:${entry.id}`),
  ...strategyEntries.map((entry) => `strategy:${entry.id}`),
  ...wordEntries.map((entry) => `word:${entry.id}`),
  ...BLINDFOLD_CARDS.map(({ cardId }) => cardId),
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

  it('keeps what the blindfold questions gave before they left', () => {
    const withCards = projectPoints(VISION_EVENTS, RETIRED_CARD_RATINGS, NOW).total;
    expect(projectPoints(VISION_EVENTS, new Map(), NOW).total).toBe(withCards);
    expect(withCards).toBe(185);
    expect(countStreakDays(VISION_EVENTS, new Map(), [], '2026-03-20', NOW)).toBe(1);
    expect(projectSkillRatings(VISION_EVENTS, new Map(), NOW).get('vision')).toEqual({
      rating: 1639,
      answerCount: 33,
    });
  });

  it('never asks a retired blindfold question again, even when it is due', () => {
    const due = { dueAt: '2026-03-19T08:00:00.000Z', stability: 1, difficulty: 1, lapses: 0 };
    const states = new Map(VISION_EVENTS.map(({ cardId }) => [cardId, { cardId, ...due }]));
    const asked = selectSessionCards({
      cards: BLINDFOLD_CARDS,
      states,
      rating: 1200,
      today: '2026-03-20',
      utcOffsetMinutes: 0,
      count: BLINDFOLD_CARDS.length,
      seed: 'seed',
    });
    expect(states.size).toBe(33);
    expect(asked.filter(({ cardId }) => RETIRED_CARD_RATINGS.has(cardId))).toEqual([]);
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
      vision:blindfold-capture-17frn9
      vision:blindfold-capture-187ipo
      vision:blindfold-capture-1bp7qr
      vision:blindfold-capture-1bsluy
      vision:blindfold-capture-1c82b3
      vision:blindfold-capture-1ca6yc
      vision:blindfold-capture-1d3v80
      vision:blindfold-capture-1demnp
      vision:blindfold-capture-1jio7n
      vision:blindfold-capture-1k791x
      vision:blindfold-capture-1ms3sd
      vision:blindfold-capture-1nhm8j
      vision:blindfold-capture-1qhtgp
      vision:blindfold-capture-2s24r
      vision:blindfold-capture-3ky2q
      vision:blindfold-capture-42yu
      vision:blindfold-capture-7ewp2
      vision:blindfold-capture-853l8
      vision:blindfold-capture-d8ceo
      vision:blindfold-capture-dmpex
      vision:blindfold-capture-eprtv
      vision:blindfold-capture-fk5ig
      vision:blindfold-capture-gbcng
      vision:blindfold-capture-ha13t
      vision:blindfold-capture-hiatb
      vision:blindfold-capture-ig8cw
      vision:blindfold-capture-iu86l
      vision:blindfold-capture-ivnjf
      vision:blindfold-capture-kyhoj
      vision:blindfold-capture-p9l39
      vision:blindfold-capture-sgjp0
      vision:blindfold-check-10aajbw
      vision:blindfold-check-15myxs
      vision:blindfold-check-1ho8d2
      vision:blindfold-check-3eoveq
      vision:blindfold-check-3kqxw6
      vision:blindfold-check-4ykmx4
      vision:blindfold-check-712d3o
      vision:blindfold-check-a1i4my
      vision:blindfold-check-cbxcrg
      vision:blindfold-check-e51uxi
      vision:blindfold-check-g0phts
      vision:blindfold-check-gebgp4
      vision:blindfold-check-il0gbg
      vision:blindfold-check-iprhw4
      vision:blindfold-check-juzl88
      vision:blindfold-check-kxv8xs
      vision:blindfold-check-l30828
      vision:blindfold-check-mujy3a
      vision:blindfold-check-nev2t0
      vision:blindfold-check-pexet6
      vision:blindfold-check-r3g5nw
      vision:blindfold-check-rsq12q
      vision:blindfold-check-uz9qo0
      vision:blindfold-check-zsxt9u
      vision:blindfold-find-move-2d8jzt
      vision:blindfold-find-move-36zjun
      vision:blindfold-find-move-60r9p3
      vision:blindfold-find-move-68jyy5
      vision:blindfold-find-move-6honf9
      vision:blindfold-find-move-7urq87
      vision:blindfold-find-move-8shbbn
      vision:blindfold-find-move-8vugk5
      vision:blindfold-find-move-a4jmhn
      vision:blindfold-find-move-b5hqkx
      vision:blindfold-find-move-bjbl5z
      vision:blindfold-find-move-dmpspv
      vision:blindfold-find-move-e8jy8x
      vision:blindfold-find-move-fm2lrj
      vision:blindfold-find-move-hpd9y1
      vision:blindfold-find-move-i3wzdt
      vision:blindfold-find-move-jq31tx
      vision:blindfold-find-move-l3k7zv
      vision:blindfold-find-move-l7dwnv
      vision:blindfold-find-move-ldzk07
      vision:blindfold-find-move-lknnb1
      vision:blindfold-find-move-mm6c7p
      vision:blindfold-find-move-n1pjeb
      vision:blindfold-find-move-sma6pb
      vision:blindfold-find-move-t5kxqd
      vision:blindfold-find-move-uunkoz
      vision:blindfold-find-move-vbn6eb
      vision:blindfold-find-move-z4uyt5
      vision:blindfold-no-check-17tj2v
      vision:blindfold-no-check-187ipo
      vision:blindfold-no-check-1bp7qr
      vision:blindfold-no-check-1d3v80
      vision:blindfold-no-check-1f3rq9
      vision:blindfold-no-check-1nhm8j
      vision:blindfold-no-check-1qhtgp
      vision:blindfold-no-check-1rrvj9
      vision:blindfold-no-check-1s2zzo
      vision:blindfold-no-check-1soxau
      vision:blindfold-no-check-1zm3rv
      vision:blindfold-no-check-20upza
      vision:blindfold-no-check-2s24r
      vision:blindfold-no-check-3ky2q
      vision:blindfold-no-check-7ewp2
      vision:blindfold-no-check-853l8
      vision:blindfold-no-check-dmpex
      vision:blindfold-no-check-eprtv
      vision:blindfold-no-check-etp7x
      vision:blindfold-no-check-fk5ig
      vision:blindfold-no-check-ha13t
      vision:blindfold-no-check-ivnjf
      vision:blindfold-no-check-kyhoj
      vision:blindfold-no-check-sgjp0
      vision:blindfold-queen-1soxau
      vision:blindfold-queen-20upza
      vision:blindfold-queen-21zako
      vision:blindfold-queen-29qhgw
      vision:blindfold-queen-2d8jzt
      vision:blindfold-queen-2lzbo2
      vision:blindfold-queen-2mi1vp
      vision:blindfold-queen-2q7mrv
      vision:blindfold-queen-2s24r
      vision:blindfold-queen-2xmwd4
      vision:blindfold-queen-31rwk2
      vision:blindfold-queen-330ctd
      vision:blindfold-queen-3ky2q
      vision:blindfold-queen-4d8j9e
      vision:blindfold-queen-4dbord
      vision:blindfold-queen-4fsgj2
      vision:blindfold-queen-4jnpu4
      vision:blindfold-queen-4jr5yj
      vision:blindfold-queen-4ntlms
      vision:blindfold-queen-4rxrhz
      vision:blindfold-queen-4vmfnk
      vision:blindfold-queen-4z7i5k
      vision:blindfold-queen-5ij8fg
      vision:blindfold-queen-dmpex
      vision:blindfold-queen-eprtv
      vision:blindfold-queen-etp7x
      vision:blindfold-queen-ivnjf
      vision:blindfold-queen-kyhoj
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
