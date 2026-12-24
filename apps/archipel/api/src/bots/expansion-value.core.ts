import type { Action } from '@domain/action.types';
import type { ImprovementTrack, ProgressCardPlay } from '@domain/cities/cities.types';
import { requireAt, requireTile, requireVertex } from '@domain/board/board-graph.core';
import { readNumberToken } from '@domain/board/coast.core';
import { countPips } from '@domain/board/harvest-score.core';
import type { DicePair } from '@domain/dice.types';
import { sumDice } from '@domain/rules/dice.core';
import { BARBARIAN_TRACK_LENGTH } from '@domain/cities/barbarian.core';
import { DEFENDER_STRENGTH } from '@domain/cities/cities-access.core';
import { METROPOLIS_LEVEL } from '@domain/cities/improvement.core';
import { BANK_GIFT_CARDS } from '@domain/cities/progress-card.core';
import { changeCount, countCards, readCount } from '@domain/rules/hand.core';
import type { EdgeId, HandCard, Resource, TileId } from '@domain/board/board.types';
import type { CitiesPublicState, SeatView } from '@domain/views/seat-view.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { BotPosition } from './bot-position.types';
import {
  CITY_WALL_VALUE,
  DEFENDER_VALUE,
  PROGRESS_CARD_PLAY_VALUE,
  ROAD_BUILDING_BONUS,
  projectAction,
} from './bot-position.core';
import type { StyleWeights } from './bot-styles.core';
import { readOwnSeat } from './bot-view.core';
import { measureChanceToHold } from './hidden-estimate.core';
import { LEADER_SHARE, readLeader, scoreBlockerTile } from './bot-decision.core';
import { addIslandPoints, addLongestRoadPoints } from './point-gain.core';

export const BARBARIAN_ALERT_STEPS = 2;
export const METROPOLIS_POINTS_VALUE = 20;
export const IMPROVEMENT_LEVEL_VALUE = 1;
export const BLOCKER_SWEEP_SHARE = 0.1;
export const IDLE_DEFENDER_COST = 1.5;
export const LEADER_VICTIM_VALUE = 1;
export const OWN_ROAD_COST = 5;
export const MERCHANT_SHARE_VALUE = 0.2;
export const CHEAP_TRADE_CARDS = 2;
export const CHEAP_TRADE_VALUE = 0.8;
export const CHEAP_TRADE_MINIMUM_CARDS = 4;

function gain(position: BotPosition, card: HandCard, count: number): BotPosition {
  return { ...position, hand: changeCount(position.hand, card, count) };
}

function reward(position: BotPosition, bonus: number): BotPosition {
  return { ...position, bonus: position.bonus + bonus };
}

function countOwnCities(view: SeatView): number {
  const seat = readOwnSeat(view);
  return view.buildings.filter((building) => building.seat === seat && building.kind === 'city')
    .length;
}

// @FollowsBlueprint core-decision
export function isBarbarianThreat(view: SeatView): boolean {
  if (view.cities === null) return false;
  const strength = view.buildings.filter((building) => building.kind === 'city').length;
  const defense = view.cities.defenders
    .filter((defender) => defender.isActive)
    .reduce((total, defender) => total + DEFENDER_STRENGTH[defender.level], 0);
  const isNear = view.cities.barbarianPosition + BARBARIAN_ALERT_STEPS >= BARBARIAN_TRACK_LENGTH;
  return isNear && countOwnCities(view) > 0 && defense < strength;
}

function readLevel(cities: CitiesPublicState, seat: SeatIndex, track: ImprovementTrack): number {
  return requireAt(cities.seats, seat).improvements[track];
}

function scoreImprovement(
  view: SeatView,
  cities: CitiesPublicState,
  track: ImprovementTrack,
): number {
  const seat = readOwnSeat(view);
  const level = readLevel(cities, seat, track) + 1;
  const holder = cities.metropolises.find((metropolis) => metropolis.track === track)?.seat;
  const held = holder === undefined ? 0 : readLevel(cities, holder, track);
  const canTake = level >= METROPOLIS_LEVEL && holder !== seat && level > held;
  return (canTake ? METROPOLIS_POINTS_VALUE : 0) + IMPROVEMENT_LEVEL_VALUE * level;
}

function scoreDefenderNeed(view: SeatView): number {
  return isBarbarianThreat(view) ? DEFENDER_VALUE : -IDLE_DEFENDER_COST;
}

function scoreWallNeed(view: SeatView, position: BotPosition): number {
  const isCrowded = countCards(position.hand) + 1 >= position.handLimit;
  return isCrowded || isBarbarianThreat(view) ? CITY_WALL_VALUE : 0;
}

function countExpectedLevy(view: SeatView, resource: Resource): number {
  const seat = readOwnSeat(view);
  return Math.round(
    view.seats
      .filter((current) => current.seat !== seat)
      .reduce((total, current) => total + measureChanceToHold(view, current.seat, resource), 0),
  );
}

const LEVEL_OF_BUILDING = { settlement: 1, city: 2 } as const;

function measureOwnShare(view: SeatView, tile: TileId): number {
  const seat = readOwnSeat(view);
  return view.buildings
    .filter(
      (building) =>
        building.seat === seat && requireVertex(view.board, building.vertex).tiles.includes(tile),
    )
    .reduce((share, building) => share + LEVEL_OF_BUILDING[building.kind], 0);
}

function scoreChosenDice(view: SeatView, dice: DicePair): number {
  const total = sumDice(dice);
  return view.board.tiles
    .filter((tile) => tile.id !== view.blocker && readNumberToken(tile.face) === total)
    .reduce((score, tile) => score + measureOwnShare(view, tile.id), 0);
}

export const CHOSEN_DICE_MINIMUM_SHARE = 2;

export function chooseDiceBeforeRoll(view: SeatView): Action | null {
  const scored = view.legalActions.flatMap((action) =>
    action.type === 'play-progress-card' && action.card.kind === 'choose-dice'
      ? [{ action, share: scoreChosenDice(view, action.card.dice) }]
      : [],
  );
  const best = scored.reduce<(typeof scored)[number] | null>(
    (kept, entry) => (kept === null || entry.share > kept.share ? entry : kept),
    null,
  );
  return best !== null && best.share >= CHOSEN_DICE_MINIMUM_SHARE ? best.action : null;
}

function scoreTokenSwap(view: SeatView, [first, second]: readonly [TileId, TileId]): number {
  const firstFace = requireTile(view.board, first).face;
  const secondFace = requireTile(view.board, second).face;
  return (
    (measureOwnShare(view, first) - measureOwnShare(view, second)) *
    (countPips(secondFace) - countPips(firstFace))
  );
}

function scoreMerchantTile(view: SeatView, tile: TileId): number {
  const pips = countPips(requireTile(view.board, tile).face);
  return MERCHANT_SHARE_VALUE * measureOwnShare(view, tile) * pips;
}

function projectMerchant(view: SeatView, position: BotPosition, tile: TileId): BotPosition {
  // Stryker disable next-line OptionalChaining: equivalent mutant, since only a game with the city expansion lists the merchant
  const held = view.cities?.merchant;
  if (held?.seat === position.seat) {
    return reward(position, scoreMerchantTile(view, tile) - scoreMerchantTile(view, held.tile));
  }
  return reward(
    { ...position, victoryPoints: position.victoryPoints + 1 },
    scoreMerchantTile(view, tile),
  );
}

function scoreCheapTrades(position: BotPosition, card: HandCard): number {
  const held = readCount(position.hand, card);
  if (held < CHEAP_TRADE_MINIMUM_CARDS) return 0;
  return CHEAP_TRADE_VALUE * Math.floor(held / CHEAP_TRADE_CARDS);
}

function scoreRoadRemoval(view: SeatView, edge: EdgeId): number {
  const isOwn = view.roads.some((road) => road.edge === edge && road.seat === readOwnSeat(view));
  return isOwn ? -OWN_ROAD_COST : PROGRESS_CARD_PLAY_VALUE;
}

function scoreVictim(view: SeatView, victim: SeatIndex): number {
  return PROGRESS_CARD_PLAY_VALUE + (victim === readLeader(view) ? LEADER_VICTIM_VALUE : 0);
}

function projectProgress(
  view: SeatView,
  position: BotPosition,
  card: ProgressCardPlay,
  weights: StyleWeights,
): BotPosition {
  switch (card.kind) {
    case 'choose-dice':
      return reward(position, scoreChosenDice(view, card.dice));
    case 'swap-number-tokens':
      return reward(position, scoreTokenSwap(view, card.tiles));
    case 'cheaper-improvement':
      return view.cities === null
        ? position
        : reward(position, scoreImprovement(view, view.cities, card.track));
    case 'cheaper-city':
      return gain(
        gain(
          projectAction(view, position, { type: 'place-city', vertex: card.vertex }, weights),
          'wheat',
          1,
        ),
        'ore',
        1,
      );
    case 'free-promotions':
      return reward(position, card.defenders.length * scoreDefenderNeed(view));
    case 'double-wheat':
      return gain(position, 'wheat', BANK_GIFT_CARDS);
    case 'double-ore':
      return gain(position, 'ore', BANK_GIFT_CARDS);
    case 'free-roads':
      return reward(position, ROAD_BUILDING_BONUS);
    case 'free-city-wall':
      return reward(position, CITY_WALL_VALUE + scoreWallNeed(view, position));
    case 'resource-levy':
      return gain(position, card.resource, countExpectedLevy(view, card.resource));
    case 'commodity-levy':
      return gain(position, card.commodity, 1);
    case 'activate-all-defenders':
      return reward(position, scoreDefenderNeed(view));
    case 'blocker-sweep':
      return reward(
        position,
        BLOCKER_SWEEP_SHARE * scoreBlockerTile(view, card.tile, LEADER_SHARE),
      );
    case 'place-merchant':
      return projectMerchant(view, position, card.tile);
    case 'cheap-trades':
      return reward(position, scoreCheapTrades(position, card.card));
    case 'remove-road':
      return reward(position, scoreRoadRemoval(view, card.edge));
    case 'take-from-leader':
    case 'desert-defender':
    case 'spy':
      return reward(position, scoreVictim(view, card.victim));
    case 'forced-exchange':
    case 'displace-defender':
    case 'sabotage':
    case 'collect-gifts':
      return reward(position, PROGRESS_CARD_PLAY_VALUE);
  }
}

function moveShip(position: BotPosition, origin: EdgeId, destination: EdgeId): BotPosition {
  return {
    ...position,
    roads: position.roads.map((road) =>
      road.edge === origin ? { ...road, edge: destination } : road,
    ),
  };
}

export function projectSolidAction(
  view: SeatView,
  position: BotPosition,
  action: Action,
  weights: StyleWeights,
): BotPosition {
  const projected = projectAction(view, position, action, weights);
  switch (action.type) {
    case 'move-ship':
      return moveShip(position, action.from, action.to);
    case 'place-road':
    case 'place-ship':
      return addLongestRoadPoints(view, projected);
    case 'place-settlement':
      return addIslandPoints(view, projected, action.vertex);
    case 'improve-city':
      return view.cities === null
        ? projected
        : reward(projected, scoreImprovement(view, view.cities, action.track));
    case 'build-defender':
    case 'activate-defender':
    case 'promote-defender':
      return reward(projected, scoreDefenderNeed(view));
    case 'build-city-wall':
      return reward(projected, scoreWallNeed(view, position));
    case 'play-progress-card':
      return projectProgress(view, position, action.card, weights);
    default:
      return projected;
  }
}
