import type { Refusal } from '../action.types';
import type { HandCardCounts, TileId } from '../board/board.types';
import { requireTile, requireVertex } from '../board/board-graph.core';
import { isLandTile } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { ClassicDecision, GameState, PendingDecision } from '../game-state.types';
import { BLOCKER_KINDS, type BlockerKind } from '../sea/sea.types';
import { countWallBonus } from '../cities/city-points.core';
import { IllegalStateError } from '../illegal-state.core';
import { moveCardsBetweenSeats, moveCardsToBank } from './build-cost.core';
import { requireSeat, requireTurn } from './game-access.core';
import { countCards, hasCards, isCountableHand, readCount } from './hand.core';
import { decidePlay, type Play, requireOutcome } from './play.core';
import { countPublicVictoryPoints } from './victory.core';

export const HAND_LIMIT = 7;
export const DISCARD_SHARE_DIVISOR = 2;
export const FRIENDLY_BLOCKER_MAXIMUM_POINTS = 2;

function listMovableBlockers(state: GameState): readonly BlockerKind[] {
  return state.sea === null ? ['blocker'] : BLOCKER_KINDS;
}

// @FollowsBlueprint core-decision
export function startBlockerMove(
  state: GameState,
  seat: SeatIndex,
  blockers: readonly BlockerKind[] = listMovableBlockers(state),
): GameState {
  const decision: ClassicDecision = { kind: 'move-blocker', seat, blockers };
  return { ...state, phase: 'awaiting-decisions', pending: [decision] };
}

export function startSeven(state: GameState, roller: SeatIndex): GameState {
  const discards = state.seats
    .filter(
      (current) => countCards(current.hand) > HAND_LIMIT + countWallBonus(state, current.seat),
    )
    .map((current): PendingDecision => ({
      kind: 'discard',
      seat: current.seat,
      count: Math.floor(countCards(current.hand) / DISCARD_SHARE_DIVISOR),
      cause: 'seven',
    }));
  return discards.length === 0
    ? startBlockerMove(state, roller)
    : { ...state, phase: 'awaiting-decisions', pending: discards };
}

function resumeTurn(state: GameState): GameState {
  return { ...state, phase: requireTurn(state).hasRolled ? 'main' : 'roll' };
}

function findDecision<TKind extends PendingDecision['kind']>(
  state: GameState,
  seat: SeatIndex,
  kind: TKind,
): Extract<PendingDecision, { kind: TKind }> | undefined {
  return state.pending.find(
    (decision): decision is Extract<PendingDecision, { kind: TKind }> =>
      decision.kind === kind && decision.seat === seat,
  );
}

function refuseDecisionPhase(state: GameState): Refusal | null {
  return state.phase === 'awaiting-decisions' ? null : 'wrong-phase';
}

function refuseDiscard(state: GameState, seat: SeatIndex, cards: HandCardCounts): Refusal | null {
  const decision = findDecision(state, seat, 'discard');
  if (decision === undefined) return 'nothing-to-decide';
  const isExact = isCountableHand(cards) && countCards(cards) === decision.count;
  return isExact && hasCards(requireSeat(state, seat).hand, cards) ? null : 'invalid-discard';
}

function isSabotageDiscard(state: GameState): boolean {
  // Stryker disable MethodExpression,ConditionalExpression: equivalent mutant, since one seven or one sabotage raises every pending discard with the same cause, and only a discard carries a cause.
  return state.pending.some(
    (decision) => decision.kind === 'discard' && decision.cause === 'sabotage',
  );
  // Stryker restore MethodExpression,ConditionalExpression
}

function finishDiscards(state: GameState, isSabotage: boolean): GameState {
  return isSabotage ? resumeTurn(state) : startBlockerMove(state, requireTurn(state).seat);
}

export function prepareDiscard(state: GameState, seat: SeatIndex, cards: HandCardCounts): Play {
  return decidePlay(refuseDecisionPhase(state) ?? refuseDiscard(state, seat, cards), () => {
    const isSabotage = isSabotageDiscard(state);
    const discarded = moveCardsToBank(state, seat, cards);
    const pending = state.pending.filter((decision) => decision.seat !== seat);
    return pending.length === 0
      ? finishDiscards({ ...discarded, pending }, isSabotage)
      : { ...discarded, pending };
  });
}

function listProtectedSeats(state: GameState, mover: SeatIndex): SeatIndex[] {
  return state.seats
    .filter(
      (current) =>
        current.seat !== mover &&
        countPublicVictoryPoints(state, current.seat) <= FRIENDLY_BLOCKER_MAXIMUM_POINTS,
    )
    .map((current) => current.seat);
}

function listSeatsBeside(state: GameState, tile: TileId): SeatIndex[] {
  return state.buildings
    .filter((building) => requireVertex(state.board, building.vertex).tiles.includes(tile))
    .map((building) => building.seat);
}

function isBlockerSpot(state: GameState, tile: TileId): boolean {
  return tile !== state.blocker && isLandTile(requireTile(state.board, tile));
}

export function isProtectedByFriendlyBlocker(
  state: GameState,
  mover: SeatIndex,
  tile: TileId,
): boolean {
  if (!state.settings.friendlyBlocker) return false;
  const protectedSeats = listProtectedSeats(state, mover);
  const isGuarded = (candidate: TileId): boolean =>
    listSeatsBeside(state, candidate).some((seat) => protectedSeats.includes(seat));
  const hasOpenSpot = state.board.tiles.some(
    (candidate) => isBlockerSpot(state, candidate.id) && !isGuarded(candidate.id),
  );
  return hasOpenSpot && isGuarded(tile);
}

function refuseBlockerSpot(
  state: GameState,
  seat: SeatIndex,
  blocker: BlockerKind,
  tile: TileId,
): Refusal | null {
  const decision = findDecision(state, seat, 'move-blocker');
  if (decision === undefined) return 'nothing-to-decide';
  if (blocker !== 'blocker' || !decision.blockers.includes('blocker')) return 'blocker-inactive';
  if (state.board.tiles[tile] === undefined) return 'spot-not-legal';
  if (tile === state.blocker) return 'blocker-must-move';
  if (!isBlockerSpot(state, tile)) return 'spot-not-legal';
  return isProtectedByFriendlyBlocker(state, seat, tile) ? 'friendly-blocker-protects' : null;
}

export function listStealVictims(state: GameState, mover: SeatIndex, tile: TileId): SeatIndex[] {
  return [...new Set(listSeatsBeside(state, tile))]
    .filter((seat) => seat !== mover && countCards(requireSeat(state, seat).hand) > 0)
    .toSorted((left, right) => left - right);
}

export function prepareMoveBlocker(
  state: GameState,
  seat: SeatIndex,
  blocker: BlockerKind,
  tile: TileId,
): Play {
  return decidePlay(
    refuseDecisionPhase(state) ?? refuseBlockerSpot(state, seat, blocker, tile),
    () => {
      const victims = listStealVictims(state, seat, tile);
      const moved: GameState = { ...state, blocker: tile };
      return victims.length === 0
        ? resumeTurn({ ...moved, pending: [] })
        : { ...moved, pending: [{ kind: 'steal', seat, victims }] };
    },
  );
}

function refuseSteal(state: GameState, seat: SeatIndex, victim: SeatIndex): Refusal | null {
  const decision = findDecision(state, seat, 'steal');
  if (decision === undefined) return 'nothing-to-decide';
  return decision.victims.includes(victim) ? null : 'invalid-steal-target';
}

export function prepareSteal(state: GameState, seat: SeatIndex, victim: SeatIndex): Play {
  return decidePlay(refuseDecisionPhase(state) ?? refuseSteal(state, seat, victim), (context) => {
    const stolen = requireOutcome(context, 'stolenCards').find((card) => card.victim === victim);
    if (stolen === undefined || readCount(requireSeat(state, victim).hand, stolen.card) === 0) {
      throw new IllegalStateError(`Record ${context.revision} steals no card seat ${victim} holds`);
    }
    const robbed = moveCardsBetweenSeats(state, victim, seat, { [stolen.card]: 1 });
    return resumeTurn({ ...robbed, pending: [] });
  });
}
