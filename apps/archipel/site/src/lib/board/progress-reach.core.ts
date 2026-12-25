import type { Action } from '@domain/action.types';
import type { VertexId } from '@domain/board/board.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import type { BoardAddress, BoardReach } from './board-targets.core';

const NONE: BoardReach = { kind: 'none' };

const spotAt = (address: BoardAddress): BoardReach => ({
  kind: 'spot',
  type: 'play-progress-card',
  address,
});

const moveBetween = (origin: BoardAddress, target: BoardAddress): BoardReach => ({
  kind: 'move',
  type: 'play-progress-card',
  move: { from: origin, to: target },
});

function readPromotionReach(defenders: readonly VertexId[]): BoardReach {
  const [first, second, ...rest] = defenders;
  if (first === undefined || rest.length > 0) return NONE;
  return second === undefined
    ? spotAt({ kind: 'vertex', vertex: first })
    : moveBetween({ kind: 'vertex', vertex: first }, { kind: 'vertex', vertex: second });
}

// @FollowsBlueprint core-lookup-table
export function readProgressReach(card: ProgressCardPlay): BoardReach {
  switch (card.kind) {
    case 'free-city-wall':
    case 'cheaper-city':
      return spotAt({ kind: 'vertex', vertex: card.vertex });
    case 'place-merchant':
    case 'blocker-sweep':
      return spotAt({ kind: 'tile', tile: card.tile });
    case 'remove-road':
      return spotAt({ kind: 'edge', edge: card.edge });
    case 'displace-defender':
      return spotAt({ kind: 'vertex', vertex: card.defender });
    case 'swap-number-tokens':
      return moveBetween(
        { kind: 'tile', tile: card.tiles[0] },
        { kind: 'tile', tile: card.tiles[1] },
      );
    case 'free-promotions':
      return readPromotionReach(card.defenders);
    default:
      return NONE;
  }
}

const PLACING_CARDS: ReadonlySet<ProgressCardPlay['kind']> = new Set<ProgressCardPlay['kind']>([
  'place-merchant',
  'free-city-wall',
  'cheaper-city',
]);

export function isPlacingCard(action: Action): boolean {
  return action.type === 'play-progress-card' && PLACING_CARDS.has(action.card.kind);
}
