import { describe, expect, it } from 'vitest';
import type { BoardContent } from '@domain/board.types';
import {
  buildBars,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../../../../test/board-content-utils';
import type { Board } from '../../lib/queries/boards.queries';
import { listBoardEntries } from './board-list.core';

function name(title: string): BoardContent {
  return { name: title, components: [] };
}

function buildBoard(overrides: Partial<Board> & { readonly id: string }): Board {
  return {
    author: { memberId: 'm1', pseudo: 'Pantoufle' },
    published: null,
    waiting: null,
    draft: null,
    isLastVersionRefused: false,
    ...overrides,
  };
}

const WAITING = { versionId: 'v1', content: name('Proposé') };

function listStatesAndNames(...boards: readonly Board[]) {
  return listBoardEntries(boards).map((entry) => [entry.id, entry.state, entry.name]);
}

// @FollowsBlueprint test-pure-unit
describe('the version a row of the list shows', () => {
  it('is the one waiting, before any other', () => {
    const board = buildBoard({
      id: 'b',
      published: name('Publié'),
      waiting: WAITING,
      draft: name('Brouillon'),
    });
    expect(listStatesAndNames(board)).toEqual([['b', 'waiting', 'Proposé']]);
  });

  it('is the one of the author once an admin refused it, even over a published one', () => {
    const board = buildBoard({
      id: 'b',
      published: name('Publié'),
      draft: name('Brouillon'),
      isLastVersionRefused: true,
    });
    expect(listStatesAndNames(board)).toEqual([['b', 'refused', 'Brouillon']]);
  });

  it('is the published one while its author changes the draft', () => {
    const board = buildBoard({ id: 'b', published: name('Publié'), draft: name('Brouillon') });
    expect(listStatesAndNames(board)).toEqual([['b', 'published', 'Publié']]);
  });
});

describe('the order of the list', () => {
  it('puts what waits for an admin first, then a refusal, the published boards and the drafts', () => {
    expect(
      listStatesAndNames(
        buildBoard({ id: 'draft', draft: name('') }),
        buildBoard({ id: 'recent', published: name('') }),
        buildBoard({ id: 'refused', draft: name(''), isLastVersionRefused: true }),
        buildBoard({ id: 'older', published: name('') }),
        buildBoard({ id: 'waiting', waiting: WAITING }),
      ).map(([id]) => id),
    ).toEqual(['waiting', 'refused', 'recent', 'older', 'draft']);
  });

  it('leaves out a board that carries no version', () => {
    expect(listBoardEntries([buildBoard({ id: 'b' })])).toEqual([]);
  });
});

function sketch(components: BoardContent['components']) {
  const board = buildBoard({ id: 'b', draft: { name: 'x', components } });
  return listBoardEntries([board])[0]?.blocks.map(({ cells, tone }) => `${cells} ${tone}`);
}

describe('the sketch of a board', () => {
  it('draws each component at its size, then the free cells', () => {
    expect(sketch([buildText(), buildNumber(), buildBars({ cells: 4 })])).toEqual([
      '1 text',
      '1 figure',
      '4 chart',
      '1 free',
      '1 free',
    ]);
  });

  it('tells texts and figures from charts', () => {
    expect(sketch([buildLight(), buildShares(), buildLine(), buildBubbles()])).toEqual([
      '1 figure',
      '1 chart',
      '2 chart',
      '2 chart',
      '1 free',
      '1 free',
    ]);
    const crossings = [buildCrossing({ cells: 4 }), buildCrossing({ kind: 'bars-3d', cells: 4 })];
    expect(sketch(crossings)).toEqual(['4 chart', '4 chart']);
  });

  it('is all free cells for a board just created', () => {
    expect(sketch([])).toHaveLength(8);
  });
});
