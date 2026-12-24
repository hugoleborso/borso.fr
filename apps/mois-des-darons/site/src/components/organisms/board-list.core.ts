import type { BoardComponent, BoardContent } from '@domain/board.types';
import { countCells } from '@domain/board-layout.core';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import type { Board } from '../../lib/queries/boards.queries';
import type { SketchBlock } from '../atoms/BoardSketch';
import type { BoardState } from '../molecules/BoardRow';

export interface BoardFace {
  readonly state: BoardState;
  readonly content: BoardContent | null;
}

export interface BoardEntry {
  readonly id: string;
  readonly name: string;
  readonly authorPseudo: string;
  readonly state: BoardState;
  readonly blocks: readonly SketchBlock[];
}

const RANK_BY_STATE: Readonly<Record<BoardState, number>> = {
  waiting: 0,
  refused: 1,
  published: 2,
  draft: 3,
};

const TONE_BY_KIND: Readonly<Record<BoardComponent['kind'], SketchBlock['tone']>> = {
  text: 'text',
  number: 'figure',
  light: 'figure',
  shares: 'chart',
  bars: 'chart',
  line: 'chart',
  bubbles: 'chart',
  heat: 'chart',
  'bars-3d': 'chart',
};

export function selectListedFace(board: Board): BoardFace {
  if (board.waiting !== null) return { state: 'waiting', content: board.waiting.content };
  if (board.isLastVersionRefused) return { state: 'refused', content: board.draft };
  if (board.published !== null) return { state: 'published', content: board.published };
  return { state: 'draft', content: board.draft };
}

function listSketchBlocks({ components }: BoardContent): readonly SketchBlock[] {
  const freeCells = INPUT_BOUNDS.boardCells.maximum - countCells(components);
  return [
    ...components.map(({ id, cells, kind }) => ({ id, cells, tone: TONE_BY_KIND[kind] })),
    ...Array.from({ length: freeCells }, (_, position) => ({
      id: `free-${position}`,
      cells: 1 as const,
      tone: 'free' as const,
    })),
  ];
}

// @FollowsBlueprint core-view-projection
export function listBoardEntries(boards: readonly Board[]): readonly BoardEntry[] {
  return boards
    .flatMap((board) => {
      const { state, content } = selectListedFace(board);
      if (content === null) return [];
      return [
        {
          id: board.id,
          name: content.name,
          authorPseudo: board.author.pseudo,
          state,
          blocks: listSketchBlocks(content),
        },
      ];
    })
    .toSorted((left, right) => RANK_BY_STATE[left.state] - RANK_BY_STATE[right.state]);
}
