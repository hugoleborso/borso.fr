import { describe, expect, it } from 'vitest';
import { buildBoardContent, buildNumber } from '../../../../test/board-content-utils';
import {
  canDeleteBoard,
  findVersionToDecide,
  selectProposalOffer,
  selectProposalStep,
} from './board-actions.core';

const CONTENT = buildBoardContent({ name: 'Qui dort ?' });
const OTHER = buildBoardContent({ name: 'Qui ronfle ?' });
const WAITING = { versionId: 'v1', content: CONTENT };
const ADMIN = { isAdmin: true, phase: 'running' } as const;

// @FollowsBlueprint test-pure-unit
describe('selectProposalStep', () => {
  it.each([
    ['no name', buildBoardContent({ name: '  ' }), 'incomplete'],
    ['no component', buildBoardContent({ components: [] }), 'incomplete'],
    ['a name of one letter and a component', buildBoardContent({ name: 'A' }), 'ready'],
  ])('reads a board never sent, with %s', (_board, content, step) => {
    expect(selectProposalStep(content, { waiting: null, published: null })).toBe(step);
  });

  it('has nothing to send while the board says what its last copy says', () => {
    const typed = { ...CONTENT, name: 'Qui dort ? ' };
    expect(selectProposalStep(typed, { waiting: WAITING, published: null })).toBe('nothing-new');
    expect(selectProposalStep(CONTENT, { waiting: null, published: CONTENT })).toBe('nothing-new');
    expect(selectProposalStep(CONTENT, { waiting: null, published: OTHER })).toBe('ready');
  });

  it('lets an author take back a waiting change by proposing the published board', () => {
    expect(selectProposalStep(OTHER, { waiting: WAITING, published: OTHER })).toBe('ready');
  });

  it('compares the settings, whatever the order they were written in', () => {
    const [number] = CONTENT.components;
    const reversed = Object.fromEntries(Object.entries(number!).toReversed());
    const written = { ...CONTENT, components: [Object.assign(reversed, buildNumber())] };
    expect(selectProposalStep(written, { waiting: WAITING, published: null })).toBe('nothing-new');
  });
});

describe('canDeleteBoard', () => {
  it('holds until a version is published', () => {
    expect(canDeleteBoard({ published: null })).toBe(true);
    expect(canDeleteBoard({ published: CONTENT })).toBe(false);
  });
});

describe('findVersionToDecide', () => {
  it('gives an admin the copy on screen, when it waits', () => {
    expect(findVersionToDecide({ version: 'waiting', waiting: WAITING }, ADMIN)).toBe('v1');
    expect(findVersionToDecide({ version: 'waiting', waiting: null }, ADMIN)).toBeNull();
    expect(findVersionToDecide({ version: 'published', waiting: WAITING }, ADMIN)).toBeNull();
  });

  it('gives nothing to a member, nor to an admin once the month is over', () => {
    const board = { version: 'waiting', waiting: WAITING } as const;
    expect(findVersionToDecide(board, { ...ADMIN, isAdmin: false })).toBeNull();
    expect(findVersionToDecide(board, { ...ADMIN, phase: 'over' })).toBeNull();
    expect(findVersionToDecide(board, { ...ADMIN, phase: 'before' })).toBe('v1');
  });
});

describe('selectProposalOffer', () => {
  it.each([
    ['ready', false, 'open'],
    ['ready', true, 'locked'],
    ['incomplete', false, 'locked'],
    ['nothing-new', false, 'hidden'],
    ['nothing-new', true, 'hidden'],
  ] as const)('draws a board %s, while it is sent: %s', (step, isPending, offer) => {
    expect(selectProposalOffer(step, isPending)).toBe(offer);
  });
});
