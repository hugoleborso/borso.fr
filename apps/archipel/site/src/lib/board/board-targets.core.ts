import type { Action, ActionType } from '@domain/action.types';
import type { EdgeId, TileId, VertexId } from '@domain/board/board.types';
import { isPlacingCard, readProgressReach } from './progress-reach.core';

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

export type TargetRole = 'spot' | 'move-source' | 'move-in-progress' | 'move-destination';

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

function readDestination(action: Action): BoardAddress | null {
  const reach = readReach(action);
  switch (reach.kind) {
    case 'none':
      return null;
    case 'spot':
      return reach.address;
    case 'move':
      return reach.move.to;
  }
}

export function selectChosenSpot(
  movingFrom: BoardAddress | null,
  choice: BoardTarget | null,
  awaited: Action | null,
): BoardAddress | null {
  if (movingFrom !== null) return movingFrom;
  if (choice !== null) return choice.address;
  return awaited === null ? null : readDestination(awaited);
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
  const started = moves.filter(({ move }) => keyOfAddress(move.from) === fromKey);
  return [
    ...groupByAddress(
      started.map(({ action, move, type }) => ({ address: move.from, action, type })),
      'move-in-progress',
    ),
    ...groupByAddress(
      started.map(({ action, move, type }) => ({ address: move.to, action, type })),
      'move-destination',
    ),
  ];
}

export type TapOutcome =
  | { readonly kind: 'act'; readonly action: Action }
  | { readonly kind: 'choose'; readonly target: BoardTarget }
  | { readonly kind: 'start-move'; readonly from: BoardAddress }
  | { readonly kind: 'cancel-move' }
  | { readonly kind: 'let-go' };

export type PressManner = 'hint' | 'place' | 'plan';

export const PLACEMENT_TYPES: ReadonlySet<ActionType> = new Set<ActionType>([
  'place-road',
  'place-ship',
  'place-settlement',
  'place-city',
  'build-city-wall',
  'build-defender',
]);

export function isBlockerMove(action: Action): boolean {
  if (action.type === 'move-blocker') return true;
  return action.type === 'play-progress-card' && action.card.kind === 'blocker-sweep';
}

function shouldAskFirst(action: Action, manner?: PressManner): boolean {
  return (
    isBlockerMove(action) ||
    isPlacingCard(action) ||
    (manner !== 'plan' && PLACEMENT_TYPES.has(action.type))
  );
}

export function decideTap(target: BoardTarget, manner?: PressManner): TapOutcome {
  if (target.role === 'move-in-progress') return { kind: 'cancel-move' };
  if (target.role === 'move-source') return { kind: 'start-move', from: target.address };
  const [only, ...others] = target.actions;
  const isAlone = others.length === 0 && !target.canStartMove;
  if (only !== undefined && isAlone && !shouldAskFirst(only, manner)) {
    return { kind: 'act', action: only };
  }
  return { kind: 'choose', target };
}

export function decideTapOn(target: BoardTarget | null, manner?: PressManner): TapOutcome {
  return target === null ? { kind: 'let-go' } : decideTap(target, manner);
}

export interface TapHandlers {
  readonly act: (action: Action) => void;
  readonly choose: (target: BoardTarget) => void;
  readonly startMove: (from: BoardAddress) => void;
  readonly cancelMove: () => void;
  readonly letGo: () => void;
}

export function routeTap(outcome: TapOutcome, handlers: TapHandlers): void {
  switch (outcome.kind) {
    case 'act':
      handlers.act(outcome.action);
      return;
    case 'choose':
      handlers.choose(outcome.target);
      return;
    case 'start-move':
      handlers.startMove(outcome.from);
      return;
    case 'cancel-move':
      handlers.cancelMove();
      return;
    case 'let-go':
      handlers.letGo();
      return;
  }
}

const ACTIVATION_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);

export function isActivationKey(key: string): boolean {
  return ACTIVATION_KEYS.has(key);
}
