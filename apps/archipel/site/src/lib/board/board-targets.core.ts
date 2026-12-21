import type { Action, ActionType } from '@domain/action.types';
import type { EdgeId, TileId, VertexId } from '@domain/board/board.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';

export type BoardAddress =
  | { readonly kind: 'vertex'; readonly vertex: VertexId }
  | { readonly kind: 'edge'; readonly edge: EdgeId }
  | { readonly kind: 'tile'; readonly tile: TileId };

export interface BoardMove {
  readonly from: BoardAddress;
  readonly to: BoardAddress;
}

export const BOARD_ACTION_TYPES = [
  'place-settlement',
  'place-city',
  'build-city-wall',
  'build-defender',
  'activate-defender',
  'promote-defender',
  'choose-pillaged-city',
  'remove-defender',
  'place-deserted-defender',
  'chase-blocker',
  'relocate-defender',
  'place-road',
  'place-ship',
  'move-blocker',
  'move-ship',
  'move-defender',
  'displace-defender',
  'play-progress-card',
] as const satisfies readonly ActionType[];

export type BoardActionType = (typeof BOARD_ACTION_TYPES)[number];

export type BoardReach =
  | { readonly kind: 'none' }
  | { readonly kind: 'spot'; readonly type: BoardActionType; readonly address: BoardAddress }
  | { readonly kind: 'move'; readonly type: BoardActionType; readonly move: BoardMove };

export type TargetRole = 'spot' | 'move-source' | 'move-destination';

export interface BoardTarget {
  readonly address: BoardAddress;
  readonly actions: readonly Action[];
  readonly role: TargetRole;
  readonly labelType: BoardActionType;
  readonly canStartMove: boolean;
}

const NONE: BoardReach = { kind: 'none' };

const atVertex = (type: BoardActionType, vertex: VertexId): BoardReach => ({
  kind: 'spot',
  type,
  address: { kind: 'vertex', vertex },
});
const atEdge = (type: BoardActionType, edge: EdgeId): BoardReach => ({
  kind: 'spot',
  type,
  address: { kind: 'edge', edge },
});
const betweenVertices = (
  type: BoardActionType,
  origin: VertexId,
  destination: VertexId,
): BoardReach => ({
  kind: 'move',
  type,
  move: { from: { kind: 'vertex', vertex: origin }, to: { kind: 'vertex', vertex: destination } },
});

// @FollowsBlueprint core-lookup-table
export function readReach(action: Action): BoardReach {
  switch (action.type) {
    case 'place-settlement':
    case 'place-city':
    case 'build-city-wall':
    case 'build-defender':
    case 'activate-defender':
    case 'promote-defender':
    case 'choose-pillaged-city':
    case 'remove-defender':
    case 'place-deserted-defender':
      return atVertex(action.type, action.vertex);
    case 'chase-blocker':
      return atVertex(action.type, action.defender);
    case 'relocate-defender':
      return action.to === null ? NONE : atVertex(action.type, action.to);
    case 'place-road':
    case 'place-ship':
      return atEdge(action.type, action.edge);
    case 'move-blocker':
      return { kind: 'spot', type: action.type, address: { kind: 'tile', tile: action.tile } };
    case 'move-ship':
      return {
        kind: 'move',
        type: action.type,
        move: { from: { kind: 'edge', edge: action.from }, to: { kind: 'edge', edge: action.to } },
      };
    case 'move-defender':
    case 'displace-defender':
      return betweenVertices(action.type, action.from, action.to);
    case 'play-progress-card':
      return readProgressReach(action.card);
    case 'buy-development-card':
    case 'play-development-card':
    case 'roll':
    case 'discard':
    case 'steal':
    case 'offer-trade':
    case 'answer-trade':
    case 'confirm-trade':
    case 'withdraw-trade':
    case 'trade-with-bank':
    case 'end-turn':
    case 'pass-build-window':
    case 'vote-done':
    case 'choose-gold':
    case 'improve-city':
    case 'discard-progress-card':
    case 'choose-aqueduct-resource':
    case 'choose-progress-reward':
    case 'give-commodity':
    case 'give-cards':
    case 'take-cards':
    case 'take-progress-card':
      return NONE;
  }
}

function readProgressReach(card: ProgressCardPlay): BoardReach {
  switch (card.kind) {
    case 'free-city-wall':
    case 'cheaper-city':
      return atVertex('play-progress-card', card.vertex);
    case 'place-merchant':
    case 'blocker-sweep':
      return {
        kind: 'spot',
        type: 'play-progress-card',
        address: { kind: 'tile', tile: card.tile },
      };
    case 'remove-road':
      return atEdge('play-progress-card', card.edge);
    default:
      return NONE;
  }
}

export function keyOfAddress(address: BoardAddress): string {
  switch (address.kind) {
    case 'vertex':
      return `vertex:${address.vertex}`;
    case 'edge':
      return `edge:${address.edge}`;
    case 'tile':
      return `tile:${address.tile}`;
  }
}

interface PlacedAction {
  readonly address: BoardAddress;
  readonly action: Action;
  readonly type: BoardActionType;
}

function groupByAddress(
  entries: readonly PlacedAction[],
  role: TargetRole,
  moveSources: ReadonlySet<string> = new Set(),
): BoardTarget[] {
  const groups = new Map<
    string,
    { address: BoardAddress; actions: Action[]; type: BoardActionType }
  >();
  for (const entry of entries) {
    const key = keyOfAddress(entry.address);
    const group = groups.get(key) ?? { address: entry.address, actions: [], type: entry.type };
    group.actions.push(entry.action);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({
    address: group.address,
    actions: group.actions,
    role,
    labelType: group.type,
    canStartMove: moveSources.has(keyOfAddress(group.address)),
  }));
}

function listReaches(
  legalActions: readonly Action[],
  shownTypes: ReadonlySet<ActionType> | null,
): { readonly action: Action; readonly reach: BoardReach }[] {
  return legalActions
    .filter((action) => shownTypes === null || shownTypes.has(action.type))
    .map((action) => ({ action, reach: readReach(action) }));
}

export function listBoardTargets(
  legalActions: readonly Action[],
  shownTypes: ReadonlySet<ActionType> | null,
  movingFrom: BoardAddress | null,
): BoardTarget[] {
  const reaches = listReaches(legalActions, shownTypes);
  const spots = reaches.flatMap(({ action, reach }) =>
    reach.kind === 'spot' ? [{ address: reach.address, action, type: reach.type }] : [],
  );
  const moves = reaches.flatMap(({ action, reach }) =>
    reach.kind === 'move' ? [{ action, move: reach.move, type: reach.type }] : [],
  );
  if (movingFrom === null) {
    const spotKeys = new Set(spots.map((spot) => keyOfAddress(spot.address)));
    const sources = moves.map(({ action, move, type }) => ({ address: move.from, action, type }));
    const sourceKeys = new Set(sources.map((source) => keyOfAddress(source.address)));
    return [
      ...groupByAddress(spots, 'spot', sourceKeys),
      ...groupByAddress(
        sources.filter((source) => !spotKeys.has(keyOfAddress(source.address))),
        'move-source',
      ),
    ];
  }
  const fromKey = keyOfAddress(movingFrom);
  return groupByAddress(
    moves
      .filter(({ move }) => keyOfAddress(move.from) === fromKey)
      .map(({ action, move, type }) => ({ address: move.to, action, type })),
    'move-destination',
  );
}

export type TapOutcome =
  | { readonly kind: 'act'; readonly action: Action }
  | {
      readonly kind: 'choose';
      readonly actions: readonly Action[];
      readonly moveFrom: BoardAddress | null;
    }
  | { readonly kind: 'start-move'; readonly from: BoardAddress }
  | { readonly kind: 'cancel-move' };

export function decideTap(target: BoardTarget, movingFrom: BoardAddress | null): TapOutcome {
  if (movingFrom !== null && keyOfAddress(movingFrom) === keyOfAddress(target.address)) {
    return { kind: 'cancel-move' };
  }
  if (target.role === 'move-source') return { kind: 'start-move', from: target.address };
  const moveFrom = target.canStartMove ? target.address : null;
  const [only, ...others] = target.actions;
  if (only !== undefined && others.length === 0 && moveFrom === null) {
    return { kind: 'act', action: only };
  }
  return { kind: 'choose', actions: target.actions, moveFrom };
}

export function decideTapOn(
  target: BoardTarget | null,
  movingFrom: BoardAddress | null,
): TapOutcome | null {
  return target === null ? null : decideTap(target, movingFrom);
}

export interface TapHandlers {
  readonly act: (action: Action) => void;
  readonly choose: (actions: readonly Action[], moveFrom: BoardAddress | null) => void;
  readonly startMove: (from: BoardAddress) => void;
  readonly cancelMove: () => void;
}

export function routeTap(outcome: TapOutcome | null, handlers: TapHandlers): void {
  if (outcome === null) return;
  switch (outcome.kind) {
    case 'act':
      handlers.act(outcome.action);
      return;
    case 'choose':
      handlers.choose(outcome.actions, outcome.moveFrom);
      return;
    case 'start-move':
      handlers.startMove(outcome.from);
      return;
    case 'cancel-move':
      handlers.cancelMove();
      return;
  }
}

const ACTIVATION_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);

export function isActivationKey(key: string): boolean {
  return ACTIVATION_KEYS.has(key);
}

export interface HeldMove {
  readonly revision: number;
  readonly from: BoardAddress;
}

export function readHeldMove(held: HeldMove | null, revision: number): BoardAddress | null {
  return held?.revision === revision ? held.from : null;
}

export interface HeldChoice {
  readonly revision: number;
  readonly actions: readonly Action[];
  readonly moveFrom: BoardAddress | null;
}

export function readHeldChoice(choice: HeldChoice | null, revision: number): HeldChoice | null {
  return choice?.revision === revision ? choice : null;
}
