import { describe, expect, it } from 'vitest';
import { parseFocusCandidates } from './focus-candidates.core';

const GENERATED_AT = '2026-12-06T18:00:00+01:00';

const ATLAS_REVIEW = {
  title: 'Livrer la revue Atlas',
  why: 'La revue de jeudi décide du budget 2027.',
  horizon: '2026-12-10',
  sujet: 'second-brain/projets/revue-atlas',
};

function candidatesFile(
  candidates: readonly unknown[],
  overrides: Record<string, unknown> = {},
): string {
  return JSON.stringify({ genere: GENERATED_AT, candidats: candidates, ...overrides });
}

const EMPTY = { generatedAt: null, candidates: [] };

// @FollowsBlueprint test-pure-unit
describe('parseFocusCandidates', () => {
  it('reads the French keys of the state into the English shape, in the order of the state', () => {
    const sport = { title: 'Reprendre le sport trois fois', why: 'Deux semaines sans séance.' };
    expect(parseFocusCandidates(candidatesFile([ATLAS_REVIEW, sport]))).toStrictEqual({
      generatedAt: GENERATED_AT,
      candidates: [
        {
          title: 'Livrer la revue Atlas',
          why: 'La revue de jeudi décide du budget 2027.',
          horizon: '2026-12-10',
          topic: 'second-brain/projets/revue-atlas',
        },
        {
          title: 'Reprendre le sport trois fois',
          why: 'Deux semaines sans séance.',
          horizon: null,
          topic: null,
        },
      ],
    });
  });

  it('answers no candidate when the state is missing, unreadable or holds no list', () => {
    expect(parseFocusCandidates(null)).toStrictEqual(EMPTY);
    expect(parseFocusCandidates('{')).toStrictEqual(EMPTY);
    expect(parseFocusCandidates(JSON.stringify({ genere: GENERATED_AT }))).toStrictEqual(EMPTY);
    expect(parseFocusCandidates(candidatesFile([], { candidats: 'six' }))).toStrictEqual(EMPTY);
  });

  it('answers no generation date when the state carries none or an empty one', () => {
    expect(parseFocusCandidates(JSON.stringify({ candidats: [] }))).toStrictEqual(EMPTY);
    expect(parseFocusCandidates(candidatesFile([], { genere: '' }))).toStrictEqual(EMPTY);
  });

  it.each([
    ['a title on two lines', 'a\nb'],
    ['a title holding the separator', 'a | b'],
    ['a title carrying bold markers', 'a **b**'],
    ['a blank title', '  '],
    ['a title longer than a line', 'a'.repeat(301)],
    ['a title that is not text', 42],
  ])('drops a candidate with %s', (_label, title) => {
    expect(
      parseFocusCandidates(candidatesFile([{ ...ATLAS_REVIEW, title }, ATLAS_REVIEW])).candidates,
    ).toHaveLength(1);
  });

  it('drops an entry that is not an object', () => {
    expect(parseFocusCandidates(candidatesFile(['Atlas'])).candidates).toStrictEqual([]);
  });

  it('trims the title it keeps', () => {
    expect(parseFocusCandidates(candidatesFile([{ title: ' Atlas ' }])).candidates[0]?.title).toBe(
      'Atlas',
    );
  });

  it.each([
    ['a why on two lines', { why: 'a\nb' }, 'why'],
    ['a why holding the separator', { why: 'a | b' }, 'why'],
    ['a horizon that is not a day', { horizon: '2026-12' }, 'horizon'],
    ['a horizon that is a word', { horizon: 'jeudi' }, 'horizon'],
    ['an empty topic', { sujet: '' }, 'topic'],
    ['a topic that is not text', { sujet: 3 }, 'topic'],
  ])('reads %s as null and keeps the candidate', (_label, override, field) => {
    const [candidate] = parseFocusCandidates(
      candidatesFile([{ ...ATLAS_REVIEW, ...override }]),
    ).candidates;
    expect(candidate).toMatchObject({ title: 'Livrer la revue Atlas', [field]: null });
  });
});
