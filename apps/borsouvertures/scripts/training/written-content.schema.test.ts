import { describe, expect, it } from 'vitest';
import { writtenContentSchema } from './written-content.schema';
import {
  buildEndgameChoiceDocument,
  buildEndgameMoveDocument,
  buildPatternDocument,
  buildPatternDocuments,
  buildStrategyDocument,
  buildText,
  buildWordDocument,
  buildWordDocuments,
} from './written-content.test-utils';

function isRead(documents: Record<string, unknown>): boolean {
  return writtenContentSchema.safeParse(documents).success;
}

function isStrategyRead(overrides: Record<string, unknown>): boolean {
  return isRead({ strategy: [buildStrategyDocument(overrides)] });
}

function buildLongText(length: number) {
  return { en: 'a'.repeat(length), fr: 'b' };
}

function buildPlans(count: number, text = buildText('Plan')) {
  return Array.from({ length: count }, (_, index) => ({
    id: `plan-${index}`,
    text,
    moveUci: 'e2e4',
  }));
}

// @FollowsBlueprint test-pure-unit
describe('writtenContentSchema', () => {
  it('reads the four files, and each of them alone or absent', () => {
    expect(
      isRead({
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
      strategy: [buildStrategyDocument({ explanation: buildText('A file \u2014 open') })],
    });
    expect(refusal.error?.issues[0]?.message).toBe('holds a long dash');
    expect(isStrategyRead({ explanation: buildText('A file \u2013 open') })).toBe(false);
  });

  it('holds a plan or a reason to 70 characters', () => {
    expect(isStrategyRead({ plans: buildPlans(3, buildLongText(70)) })).toBe(true);
    expect(isStrategyRead({ plans: buildPlans(3, buildLongText(71)) })).toBe(false);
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
