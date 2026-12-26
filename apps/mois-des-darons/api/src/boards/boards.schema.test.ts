import { describe, expect, it } from 'vitest';
import {
  buildBars,
  buildBoardContent,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../../../test/board-content-utils';
import {
  boardContentSchema,
  boardDecisionSchema,
  boardIdParamSchema,
  boardProposalSchema,
} from './boards.schema';

const SOME_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const SMALL_COMPONENTS = [buildText(), buildNumber(), buildLight(), buildShares()];

const STORED_BOARDS = [
  '{"name":"Texte","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":1,"kind":"text","text":"Le week-end, ça bosse","isPoster":true}]}',
  '{"name":"Nombre","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":1,"kind":"number","measure":"points-per-success","filters":[{"dimension":"proof","values":["with"]}],"slider":null}]}',
  '{"name":"Voyant","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"Couché hier","cells":1,"kind":"light","measure":"successes","comparison":">=","threshold":0.5,"onText":"Au lit","offText":"Dehors","filters":[{"dimension":"day","values":["2027-01-23"]}],"slider":null}]}',
  '{"name":"Parts","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":1,"kind":"shares","by":"limit","measure":"points","filters":[],"slider":{"dimension":"member","mode":"only"}}]}',
  '{"name":"Barres","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":2,"kind":"bars","x":"weekday","y":"points","color":"member","isCumulative":false,"filters":[],"slider":null}]}',
  '{"name":"Courbe","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":4,"kind":"line","x":"day","y":"goal-share","color":"member","isCumulative":true,"filters":[],"slider":null}]}',
  '{"name":"Bulles","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":4,"kind":"bubbles","by":"member","x":"active-days","y":"points","size":"tasks","filters":[],"slider":{"dimension":"day","mode":"until"}}]}',
  '{"name":"Chaleur","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":2,"kind":"heat","x":"hour","y":"member","measure":"successes","filters":[],"slider":null}]}',
  '{"name":"Barres 3D","components":[{"id":"11111111-1111-4111-8111-111111111111","title":"","cells":4,"kind":"bars-3d","x":"weekday","y":"proposer","measure":"members","filters":[{"dimension":"hour","values":["7","8"]}],"slider":{"dimension":"hour","mode":"until"}}]}',
];

function isAccepted(...components: readonly unknown[]): boolean {
  return boardContentSchema.safeParse({ name: 'Mon tableau', components }).success;
}

function buildFiltered(values: readonly string[]) {
  return buildNumber({ filters: [{ dimension: 'member', values }] });
}

// @FollowsBlueprint test-pure-unit
describe('boardContentSchema', () => {
  it('still reads each board an earlier release stored, unchanged', () => {
    const boards: readonly unknown[] = STORED_BOARDS.map((stored): unknown => JSON.parse(stored));
    expect(boards.map((board) => boardContentSchema.parse(board))).toEqual(boards);
  });

  it('takes every kind of component', () => {
    for (const component of [
      ...SMALL_COMPONENTS,
      buildBars(),
      buildLine(),
      buildBubbles(),
      buildCrossing(),
      buildCrossing({ kind: 'bars-3d' }),
    ]) {
      expect(isAccepted(component)).toBe(true);
    }
    expect(isAccepted({ ...buildNumber(), kind: 'gauge' })).toBe(false);
  });

  it('takes a draft with no name and no component yet', () => {
    expect(boardContentSchema.safeParse({ name: '', components: [] }).success).toBe(true);
  });

  it('trims the texts, and refuses the ones too long for their place', () => {
    expect(boardContentSchema.parse({ name: ' Mon tableau ', components: [] }).name).toBe(
      'Mon tableau',
    );
    const isNameAccepted = (name: string) =>
      boardContentSchema.safeParse({ name, components: [] }).success;
    expect(isNameAccepted('a'.repeat(40))).toBe(true);
    expect(isNameAccepted('a'.repeat(41))).toBe(false);
    expect(isAccepted(buildText({ title: 'a'.repeat(60), text: 'a'.repeat(120) }))).toBe(true);
    expect(isAccepted(buildText({ title: 'a'.repeat(61) }))).toBe(false);
    expect(isAccepted(buildText({ text: 'a'.repeat(121) }))).toBe(false);
    const longest = 'a'.repeat(24);
    expect(isAccepted(buildLight({ onText: longest, offText: longest }))).toBe(true);
    expect(isAccepted(buildLight({ onText: `${longest}a` }))).toBe(false);
    expect(isAccepted(buildLight({ offText: `${longest}a` }))).toBe(false);
  });

  it('compares a light with 0 to 99,999, one decimal at most', () => {
    for (const threshold of [0, 0.7, 16.1, 99_998.9, 99_999]) {
      expect(isAccepted(buildLight({ threshold }))).toBe(true);
    }
    for (const threshold of [-1, 0.25, 99_999.1]) {
      expect(isAccepted(buildLight({ threshold }))).toBe(false);
    }
  });

  it('holds 1 to 100 values in a filter', () => {
    const hundred = Array.from({ length: 100 }, (_, index) => `member-${index}`);
    expect(isAccepted(buildFiltered(hundred))).toBe(true);
    expect(isAccepted(buildFiltered([...hundred, 'one-more']))).toBe(false);
    expect(isAccepted(buildFiltered([]))).toBe(false);
    expect(isAccepted(buildFiltered(['']))).toBe(false);
    expect(isAccepted(buildFiltered(['a'.repeat(64)]))).toBe(true);
    expect(isAccepted(buildFiltered(['a'.repeat(65)]))).toBe(false);
  });

  it('refuses a component the rules of the boards do not allow', () => {
    expect(isAccepted(buildBars({ cells: 1 }))).toBe(false);
  });

  it('refuses a ninth cell, and two components with one identifier', () => {
    const wide = [buildBars({ cells: 4 }), buildLine({ cells: 4 })];
    expect(isAccepted(...wide)).toBe(true);
    expect(isAccepted(...wide, buildText())).toBe(false);
    expect(isAccepted(buildText(), buildText())).toBe(false);
  });

  it('refuses a field it does not know, anywhere', () => {
    const unknownField = { secret: 'x' };
    expect(boardContentSchema.safeParse({ ...buildBoardContent(), ...unknownField }).success).toBe(
      false,
    );
    for (const component of [
      ...SMALL_COMPONENTS,
      buildBars(),
      buildLine(),
      buildBubbles(),
      buildCrossing(),
    ]) {
      expect(isAccepted({ ...component, ...unknownField })).toBe(false);
    }
  });
});

describe('boardProposalSchema', () => {
  it('needs a name and a component', () => {
    expect(boardProposalSchema.safeParse(buildBoardContent()).success).toBe(true);
    expect(boardProposalSchema.safeParse(buildBoardContent({ name: '  ' })).success).toBe(false);
    expect(boardProposalSchema.safeParse(buildBoardContent({ components: [] })).success).toBe(
      false,
    );
  });
});

describe('the other inputs of a board', () => {
  it('name an identifier the database can read, and a decision', () => {
    expect(boardIdParamSchema.safeParse({ id: SOME_ID }).success).toBe(true);
    expect(boardIdParamSchema.safeParse({ id: 'pantoufle' }).success).toBe(false);
    expect(boardDecisionSchema.safeParse({ isAccepted: false }).success).toBe(true);
    expect(boardDecisionSchema.safeParse({}).success).toBe(false);
    expect(boardDecisionSchema.safeParse({ isAccepted: true, reason: 'Moche' }).success).toBe(
      false,
    );
  });
});
