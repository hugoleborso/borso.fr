import type { Action } from '@domain/action.types';
import type { ImprovementTrack, ProgressCardPlay } from '@domain/cities/cities.types';
import { requireAt } from '@domain/board/board-graph.core';
import { BARBARIAN_TRACK_LENGTH } from '@domain/cities/barbarian.core';
import { DEFENDER_STRENGTH } from '@domain/cities/cities-access.core';
import { METROPOLIS_LEVEL } from '@domain/cities/improvement.core';
import { BANK_GIFT_CARDS } from '@domain/cities/progress-card.core';
import { changeCount, countCards } from '@domain/rules/hand.core';
import type { EdgeId, HandCard, Resource } from '@domain/board/board.types';
import type { CitiesPublicState, SeatView } from '@domain/views/seat-view.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { BotPosition } from './bot-position.types';
import {
  CITY_WALL_VALUE,
  DEFENDER_VALUE,
  ROAD_BUILDING_BONUS,
  projectAction,
} from './bot-position.core';
import type { StyleWeights } from './bot-styles.core';
import { readOwnSeat } from './bot-view.core';
import { measureChanceToHold } from './hidden-estimate.core';
import { scoreBlockerTarget } from './solid-threat.core';

export const BARBARIAN_ALERT_STEPS = 2;
export const METROPOLIS_POINTS_VALUE = 20;
export const IMPROVEMENT_LEVEL_VALUE = 1;
export const BLOCKER_SWEEP_SHARE = 0.1;
export const IDLE_DEFENDER_COST = 1.5;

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

function projectProgress(
  view: SeatView,
  position: BotPosition,
  card: ProgressCardPlay,
): BotPosition {
  switch (card.kind) {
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
      return reward(position, BLOCKER_SWEEP_SHARE * scoreBlockerTarget(view, card.tile));
    default:
      return position;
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
      return projectProgress(view, position, action.card);
    default:
      return projected;
  }
}
