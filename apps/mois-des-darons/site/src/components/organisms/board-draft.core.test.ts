import { describe, expect, it } from 'vitest';
import {
  buildBars,
  buildBoardContent,
  buildNumber,
  buildText,
} from '../../../../test/board-content-utils';
import {
  changeDraft,
  countFreeCells,
  type DraftEvent,
  listFreeCellIds,
  openDraft,
} from './board-draft.core';

const NUMBER = buildNumber({ id: 'number' });
const BARS = buildBars({ id: 'bars', x: 'day', color: 'member' });
const CONTENT = buildBoardContent({ components: [NUMBER, BARS] });

function play(...events: readonly DraftEvent[]) {
  let draft = openDraft(CONTENT);
  for (const event of events) draft = changeDraft(draft, event);
  return draft.content;
}

const listOrder = (step: -1 | 1) =>
  play({ type: 'move', id: 'number', step, columns: 2 }).components.map(({ id }) => id);

// @FollowsBlueprint test-pure-unit
describe('changeDraft', () => {
  it('renames the board and nothing else', () => {
    expect(play({ type: 'rename', name: 'Il dort' })).toEqual({ ...CONTENT, name: 'Il dort' });
  });

  it('adds a component last', () => {
    const { components } = play({ type: 'add', id: 'new', kind: 'line' });
    expect(components.map(({ id, kind }) => [id, kind])).toEqual([
      ['number', 'number'],
      ['bars', 'bars'],
      ['new', 'line'],
    ]);
  });

  it('changes a setting of one component', () => {
    const { components } = play({ type: 'change', id: 'number', patch: { measure: 'members' } });
    expect(components).toEqual([{ ...NUMBER, measure: 'members' }, BARS]);
  });

  it('gives the same chart back after a try of another kind', () => {
    const { components } = play(
      { type: 'change-kind', id: 'bars', kind: 'number' },
      { type: 'change-kind', id: 'bars', kind: 'bars' },
    );
    expect(components).toEqual([NUMBER, BARS]);
  });

  it('moves a component, and leaves the order alone when it has nowhere to go', () => {
    expect(listOrder(1)).toEqual(['bars', 'number']);
    expect(listOrder(-1)).toEqual(['number', 'bars']);
  });

  it('removes one component', () => {
    expect(play({ type: 'remove', id: 'number' }).components).toEqual([BARS]);
  });
});

describe('the free cells', () => {
  it('are what the components leave of the eight', () => {
    expect(countFreeCells(CONTENT)).toBe(5);
    expect(listFreeCellIds(buildBoardContent({ components: [] }))).toHaveLength(8);
    const full = buildBoardContent({ components: [buildText({ cells: 4 }), BARS, NUMBER] });
    expect(listFreeCellIds(full)).toEqual(['free-0']);
  });
});
