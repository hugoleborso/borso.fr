import type {
  Action,
  Actor,
  ProgressCardDraw,
  RandomOutcome,
  RevealedTile,
  ServerEvent,
} from '@domain/action.types';
import { type NumberToken, RESOURCES, type Terrain, TERRAINS } from '@domain/board/board.types';
import { EVENT_DIE_SIDES } from '@domain/cities/cities-setup.core';
import { requireCities } from '@domain/cities/cities-access.core';
import {
  type ImprovementTrack,
  PROGRESS_CARDS,
  type ProgressCardCounts,
  type ProgressCardKind,
} from '@domain/cities/cities.types';
import {
  countProgressCards,
  listProgressDrawers,
  readRedDie,
} from '@domain/cities/progress-draw.core';
import type { DicePair } from '@domain/dice.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { DEVELOPMENT_CARDS, type GameState } from '@domain/game-state.types';
import { IllegalStateError } from '@domain/illegal-state.core';
import { EVERY_DICE_PAIR } from '@domain/rules/dice.core';
import { requireSeat } from '@domain/rules/game-access.core';
import { changeCount, HAND_CARDS, readCount } from '@domain/rules/hand.core';
import { listTilesToReveal } from '@domain/sea/hidden-tile.core';
import type { HiddenTilePool } from '@domain/sea/sea.types';

export type PickIndex = (size: number) => number;

const PRODUCING_TERRAINS: ReadonlySet<Terrain> = new Set<Terrain>([...RESOURCES, 'gold']);

function pickFrom<Item>(items: readonly Item[], pick: PickIndex): Item {
  const drawn = items[pick(items.length)];
  if (drawn === undefined) throw new IllegalStateError(`Nothing to draw among ${items.length}`);
  return drawn;
}

function pickWeighted<Item extends string>(
  items: readonly Item[],
  counts: Readonly<Partial<Record<Item, number>>>,
  pick: PickIndex,
): Item {
  return pickFrom(
    items.flatMap((item) => Array.from({ length: readCount(counts, item) }, () => item)),
    pick,
  );
}

function drawDice(state: GameState, pick: PickIndex): DicePair {
  return state.cities?.chosenDice ?? pickFrom(state.decks.balancedDice ?? EVERY_DICE_PAIR, pick);
}

function drawProgressCards(
  state: GameState,
  track: ImprovementTrack,
  dice: DicePair,
  pick: PickIndex,
): ProgressCardDraw[] {
  const start = requireCities(state).progressDecks[track];
  const drawers = listProgressDrawers(state, track, readRedDie(dice)).slice(
    0,
    countProgressCards(start),
  );
  let deck: ProgressCardCounts = start;
  return drawers.map((seat): ProgressCardDraw => {
    const card: ProgressCardKind = pickWeighted(PROGRESS_CARDS[track], deck, pick);
    deck = changeCount(deck, card, -1);
    return { seat, card };
  });
}

function drawReward(
  state: GameState,
  actor: Actor | null,
  track: ImprovementTrack,
  pick: PickIndex,
): RandomOutcome {
  if (actor === null || actor.kind === 'clock') {
    throw new IllegalStateError('A progress reward is drawn for a seat');
  }
  const card = pickWeighted(PROGRESS_CARDS[track], requireCities(state).progressDecks[track], pick);
  return { progressCards: [{ seat: actor.seat, card }] };
}

function drawRoll(state: GameState, pick: PickIndex): RandomOutcome {
  const dice = drawDice(state, pick);
  if (state.cities === null) return { dice };
  const eventDie = pickFrom(EVENT_DIE_SIDES, pick);
  if (eventDie === 'barbarians') return { dice, eventDie };
  return { dice, eventDie, progressCards: drawProgressCards(state, eventDie, dice, pick) };
}

function asRollerTurn(state: GameState, roller: SeatIndex, interval: number): GameState {
  return {
    ...state,
    // Stryker disable next-line BooleanLiteral: equivalent mutant, the progress drawers read only the seat of the turn.
    turn: { seat: roller, number: interval, hasRolled: true, buildWindow: null },
  };
}

function drawRushRoll(state: GameState, pick: PickIndex): RandomOutcome {
  if (state.rush === null) throw new IllegalStateError('A rush roll needs a rush running');
  return drawRoll(asRollerTurn(state, state.rush.nextBlockerMover, state.rush.interval), pick);
}

function takeFromPool(
  pool: HiddenTilePool,
  terrain: Terrain,
  token: NumberToken | null,
): HiddenTilePool {
  const tokenIndex = pool.numberTokens.findIndex((candidate) => candidate === token);
  return {
    terrains: changeCount(pool.terrains, terrain, -1),
    numberTokens: pool.numberTokens.filter((_, index) => index !== tokenIndex),
  };
}

function drawRevealedTiles(state: GameState, action: Action, pick: PickIndex): RevealedTile[] {
  if (state.sea === null) return [];
  let pool = state.sea.hiddenTiles;
  return listTilesToReveal(state, action).map((tile): RevealedTile => {
    const terrain = pickWeighted(TERRAINS, pool.terrains, pick);
    const numberToken = PRODUCING_TERRAINS.has(terrain) ? pickFrom(pool.numberTokens, pick) : null;
    pool = takeFromPool(pool, terrain, numberToken);
    return { tile, terrain, numberToken };
  });
}

function drawPlacementOutcome(
  state: GameState,
  action: Action,
  pick: PickIndex,
): RandomOutcome | null {
  const revealedTiles = drawRevealedTiles(state, action, pick);
  return revealedTiles.length === 0 ? null : { revealedTiles };
}

// @FollowsBlueprint core-decision
export function drawOutcome(
  state: GameState,
  entry: Action | ServerEvent,
  pick: PickIndex,
  actor: Actor | null = null,
): RandomOutcome | null {
  switch (entry.type) {
    case 'choose-progress-reward':
      return drawReward(state, actor, entry.track, pick);
    case 'game-started':
      return { firstSeat: pick(state.seats.length) };
    case 'roll':
      return drawRoll(state, pick);
    case 'rush-rolled':
      return drawRushRoll(state, pick);
    case 'buy-development-card':
      return {
        developmentCard: pickWeighted(DEVELOPMENT_CARDS, state.decks.developmentCards, pick),
      };
    case 'steal':
      return {
        stolenCards: [
          {
            victim: entry.victim,
            card: pickWeighted(HAND_CARDS, requireSeat(state, entry.victim).hand, pick),
          },
        ],
      };
    // Stryker disable StringLiteral,ConditionalExpression: equivalent mutant, a server event reaches no vertex, so the placement draw below also answers null.
    case 'seat-taken-over':
    case 'seat-resumed':
    case 'build-window-closed':
    case 'offer-expired':
      return null;
    // Stryker restore StringLiteral,ConditionalExpression
    default:
      return drawPlacementOutcome(state, entry, pick);
  }
}
