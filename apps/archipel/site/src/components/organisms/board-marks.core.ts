import type { Action } from '@domain/action.types';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type {
  BoardLayout,
  EdgeLayout,
  PortAnchor,
  TileLayout,
} from '@site/lib/board/board-layout.core';
import {
  type BoardAddress,
  type BoardTarget,
  keyOfAddress,
} from '@site/lib/board/board-targets.core';
import type { StandingSprite } from '@site/lib/board/figure-atlas.core';
import type { PlacedFigures } from './board-figures.core';
import {
  locateAddress,
  requireEdgeLayout,
  requireTileLayout,
  requireVertexPoint,
} from './board-places.core';

const RADII_A_CHOSEN_TILE_REACHES = 2;

export type TileTreatment = 'brass' | 'lamp';

export type EdgeGlowReach = 'open' | 'occupied' | 'chosen';

interface PlacedMark {
  readonly key: string;
  readonly target: BoardTarget | null;
  readonly isChosen: boolean;
}

export interface TileMark extends PlacedMark {
  readonly tile: TileLayout;
  readonly treatment: TileTreatment;
}

export interface EdgeMark extends PlacedMark {
  readonly edge: EdgeLayout;
  readonly reach: EdgeGlowReach;
}

export interface CornerMark extends PlacedMark {
  readonly at: Point;
}

export interface DiscMark extends CornerMark {
  readonly sprite: StandingSprite;
}

export interface BoardMarks {
  readonly tiles: readonly TileMark[];
  readonly edges: readonly EdgeMark[];
  readonly discs: readonly DiscMark[];
  readonly rounds: readonly CornerMark[];
  readonly hints: readonly CornerMark[];
  readonly isDimmed: boolean;
  readonly chosenKey: string | null;
}

export interface MarksRequest {
  readonly layout: BoardLayout;
  readonly figures: PlacedFigures;
  readonly targets: readonly BoardTarget[];
  readonly chosen: BoardAddress | null;
  readonly awaited: Action | null;
  readonly areHints?: boolean;
}

interface MarkedSpot {
  readonly address: BoardAddress;
  readonly target: BoardTarget | null;
  readonly actions: readonly Action[];
}

function isBlockerMove(action: Action): boolean {
  if (action.type === 'move-blocker') return true;
  return action.type === 'play-progress-card' && action.card.kind === 'blocker-sweep';
}

// @FollowsBlueprint core-decision
export function readTileTreatment(actions: readonly Action[]): TileTreatment {
  return actions.some(isBlockerMove) ? 'lamp' : 'brass';
}

function listMarkedSpots(request: MarksRequest, chosenKey: string | null): MarkedSpot[] {
  const { targets, chosen, awaited } = request;
  const spots = targets.map((target) => ({
    address: target.address,
    target,
    actions: target.actions,
  }));
  const isListed = targets.some((target) => keyOfAddress(target.address) === chosenKey);
  if (chosen === null || isListed) return spots;
  const actions = [awaited].filter((action) => action !== null);
  return [...spots, { address: chosen, target: null, actions }];
}

export function readEdgeReach(isChosen: boolean, isOccupied: boolean): EdgeGlowReach {
  if (isChosen) return 'chosen';
  return isOccupied ? 'occupied' : 'open';
}

export function placeMarks(request: MarksRequest): BoardMarks {
  const { layout, figures, chosen, areHints = false } = request;
  const chosenKey = chosen === null ? null : keyOfAddress(chosen);
  const spriteAt = new Map(
    figures.standing.map((figure) => [keyOfAddress(figure.address), figure.sprite]),
  );
  const occupiedKeys = new Set(
    [...figures.roads, ...figures.standing].map((figure) => keyOfAddress(figure.address)),
  );
  const tiles: TileMark[] = [];
  const edges: EdgeMark[] = [];
  const discs: DiscMark[] = [];
  const rounds: CornerMark[] = [];
  const hints: CornerMark[] = [];
  for (const { address, target, actions } of listMarkedSpots(request, chosenKey)) {
    const key = keyOfAddress(address);
    const mark = { key, target, isChosen: key === chosenKey };
    if (areHints) {
      hints.push({ ...mark, at: locateAddress(layout, address) });
      continue;
    }
    switch (address.kind) {
      case 'tile':
        tiles.push({
          ...mark,
          tile: requireTileLayout(layout, address.tile),
          treatment: readTileTreatment(actions),
        });
        break;
      case 'edge':
        edges.push({
          ...mark,
          edge: requireEdgeLayout(layout, address.edge),
          reach: readEdgeReach(mark.isChosen, occupiedKeys.has(key)),
        });
        break;
      case 'vertex': {
        const sprite = spriteAt.get(key);
        if (sprite === undefined)
          rounds.push({ ...mark, at: requireVertexPoint(layout, address.vertex) });
        else discs.push({ ...mark, at: requireVertexPoint(layout, address.vertex), sprite });
        break;
      }
    }
  }
  return {
    tiles: tiles.toSorted((left, right) => Number(left.isChosen) - Number(right.isChosen)),
    edges,
    discs,
    rounds,
    hints,
    isDimmed: edges.length > 0 || tiles.some((mark) => mark.treatment === 'lamp'),
    chosenKey,
  };
}

// @FollowsBlueprint core-decision
export function isPortCrossed(
  { tile, sea }: Pick<PortAnchor, 'tile' | 'sea'>,
  { tiles }: Pick<BoardMarks, 'tiles'>,
  { blockers }: Pick<PlacedFigures, 'blockers'>,
): boolean {
  const key = keyOfAddress({ kind: 'tile', tile });
  const isBlockerHere = blockers.some(({ address }) => keyOfAddress(address) === key);
  return (
    isBlockerHere ||
    tiles.some(
      ({ isChosen, tile: { centre } }) =>
        isChosen &&
        Math.hypot(centre.x - sea.x, centre.y - sea.y) < HEX_RADIUS * RADII_A_CHOSEN_TILE_REACHES,
    )
  );
}
