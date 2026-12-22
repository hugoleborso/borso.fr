import { describe, expect, it } from 'vitest';
import { writtenContentSchema } from './written-content.schema';
import {
  buildEndgameChoiceDocument,
  buildEndgameMoveDocument,
  buildPatternDocument,
  buildPatternDocuments,
  buildPlanDocuments,
  buildStrategyDocument,
  buildText,
  buildWordDocument,
  buildWordDocuments,
} from './written-content.test-utils';

function isRead(documents: Record<string, unknown>): boolean {
  return writtenContentSchema.safeParse(documents).success;
}

function isStrategyRead(overrides: Record<string, unknown>): boolean {
  return isRead({ plans: buildPlanDocuments(), strategy: [buildStrategyDocument(overrides)] });
}

function buildLongText(length: number) {
  return { en: 'a'.repeat(length), fr: 'b' };
}

function buildReasons(length: number) {
  return ['one', 'two', 'three'].map((id) => ({ id, text: buildLongText(length) }));
}

function buildPlans(count: number) {
  return Array.from({ length: count }, () => ({ id: 'centre', moveUci: 'e2e4' }));
}

function isLabelRead(label: { en: string; fr: string }): boolean {
  return isRead({ plans: [{ id: 'centre', label }] });
}

// @FollowsBlueprint test-pure-unit
describe('writtenContentSchema', () => {
  it('reads the five files, and each of them alone or absent', () => {
    expect(
      isRead({
        plans: buildPlanDocuments(),
        strategy: [buildStrategyDocument()],
        patterns: buildPatternDocuments(),
        words: buildWordDocuments(),
        endgames: [buildEndgameChoiceDocument(), buildEndgameMoveDocument()],
      }),
    ).toBe(true);
    expect(isRead({})).toBe(true);
    expect(isRead({ openings: [] })).toBe(false);
  });

  it('refuses a text that misses a language or holds only spaces', () => {
    expect(isStrategyRead({ question: { en: 'Plan?' } })).toBe(false);
    expect(isStrategyRead({ question: { en: 'Plan?', fr: '  ' } })).toBe(false);
    expect(isStrategyRead({ question: { en: 'Plan?', fr: 'Plan ?', de: 'Plan?' } })).toBe(false);
  });

  it('refuses a long dash and keeps a hyphen', () => {
    expect(isStrategyRead({ explanation: buildText('A half-open file') })).toBe(true);
    const refusal = writtenContentSchema.safeParse({
      plans: buildPlanDocuments(),
      strategy: [buildStrategyDocument({ explanation: buildText('A file \u2014 open') })],
    });
    expect(refusal.error?.issues[0]?.message).toBe('holds a long dash');
    expect(isStrategyRead({ explanation: buildText('A file \u2013 open') })).toBe(false);
  });

  it('holds a reason to 70 characters', () => {
    expect(isStrategyRead({ reasons: buildReasons(70) })).toBe(true);
    expect(isStrategyRead({ reasons: buildReasons(71) })).toBe(false);
  });

  it('takes a plan of the catalogue and refuses any other', () => {
    const { plans } = buildStrategyDocument();
    const stranger = { id: 'luck', moveUci: 'e2e3' };
    expect(isStrategyRead({ plans: [...plans, { id: 'king', moveUci: 'e2e3' }] })).toBe(true);
    const refusal = writtenContentSchema.safeParse({
      plans: buildPlanDocuments(),
      strategy: [buildStrategyDocument(), buildStrategyDocument({ plans: [...plans, stranger] })],
    });
    expect(refusal.error?.issues).toEqual([
      {
        code: 'custom',
        path: ['strategy', 1, 'plans', 3, 'id'],
        message: '"luck" is not in the catalogue of plans',
      },
    ]);
    expect(isRead({ strategy: [buildStrategyDocument()] })).toBe(false);
  });

  it('refuses a plan of a card that writes its own label', () => {
    const { plans } = buildStrategyDocument();
    const labelled = plans.map((plan) => ({ ...plan, text: buildText('Push') }));
    expect(isStrategyRead({ plans: labelled })).toBe(false);
  });

  it('holds the label of a plan to 48 characters', () => {
    expect(isLabelRead(buildLongText(48))).toBe(true);
    expect(isLabelRead(buildLongText(49))).toBe(false);
  });

  it.each(['Push to e4', 'Play O-O', 'Answer ...now', 'Bring the N in', 'Play Nf now'])(
    'refuses the label "%s", which names a move, a square or a piece letter',
    (label) => {
      expect(isLabelRead({ en: label, fr: 'Joue' })).toBe(false);
      expect(isLabelRead({ en: 'Play', fr: label })).toBe(false);
    },
  );

  it('says why it refuses a label, and keeps a plain capital word', () => {
    expect(isLabelRead({ en: 'Break the Centre open', fr: 'Fixe un pion' })).toBe(true);
    const refusal = writtenContentSchema.safeParse({
      plans: [{ id: 'centre', label: buildText('Push to e4') }],
    });
    expect(refusal.error?.issues[0]?.message).toBe('names a move, a square or a piece letter');
  });

  it('holds a question and a feedback to 160 characters, and an explanation to 280', () => {
    expect(isStrategyRead({ question: buildLongText(160) })).toBe(true);
    expect(isStrategyRead({ question: buildLongText(161) })).toBe(false);
    expect(isStrategyRead({ planFeedback: buildLongText(160) })).toBe(true);
    expect(isStrategyRead({ planFeedback: buildLongText(161) })).toBe(false);
    expect(isStrategyRead({ explanation: buildLongText(280) })).toBe(true);
    expect(isStrategyRead({ explanation: buildLongText(281) })).toBe(false);
  });

  it('holds a name to 40 characters', () => {
    const [, ...others] = buildPatternDocuments();
    const atLimit = buildPatternDocument('isolated', { name: buildLongText(40) });
    const overLimit = buildPatternDocument('isolated', { name: buildLongText(41) });
    expect(isRead({ patterns: [atLimit, ...others] })).toBe(true);
    expect(isRead({ patterns: [overLimit, ...others] })).toBe(false);
  });

  it('takes three or four plans', () => {
    expect([2, 3, 4, 5].map((count) => isStrategyRead({ plans: buildPlans(count) }))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it('takes a whole rating from 600 to 2000', () => {
    expect([599, 600, 2000, 2001, 1300.5].map((rating) => isStrategyRead({ rating }))).toEqual([
      false,
      true,
      true,
      false,
      false,
    ]);
  });

  it('takes a source only as an https address', () => {
    expect(isStrategyRead({ source: 'https://example.com/game' })).toBe(true);
    expect(isStrategyRead({ source: 'Fischer against Petrosian' })).toBe(false);
    expect(isStrategyRead({ source: 'see https://example.com' })).toBe(false);
    expect(isStrategyRead({ source: 'https://example.com and more' })).toBe(false);
  });

  it('takes two or three positions for a position type', () => {
    const { positions } = buildPatternDocument('isolated');
    const withPositions = (count: number) => {
      const chosen = [...positions, ...positions].slice(0, count);
      return isRead({ patterns: [buildPatternDocument('isolated', { positions: chosen })] });
    };
    expect([1, 2, 3, 4].map((count) => withPositions(count))).toEqual([false, true, true, false]);
  });

  it('takes exactly three distractors for a word', () => {
    const three = buildWordDocument('tempo', { distractorIds: ['pin', 'fork', 'skewer'] });
    const two = buildWordDocument('tempo', { distractorIds: ['pin', 'fork'] });
    expect(isRead({ words: [three] })).toBe(true);
    expect(isRead({ words: [two] })).toBe(false);
  });

  it('refuses a move lesson without a move and a side that is not a colour', () => {
    expect(isRead({ endgames: [buildEndgameMoveDocument({ solutionUci: [] })] })).toBe(false);
    expect(isRead({ endgames: [buildEndgameMoveDocument({ orientation: 'left' })] })).toBe(false);
  });
});
