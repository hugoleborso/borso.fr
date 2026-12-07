import { describe, expect, it } from 'vitest';
import { parseTopics } from './topics.core';

const TITLE_FIELD = 'titre';

const GENERATED_AT = '2026-12-07T03:00:00+01:00';

const ATLAS_REVIEW = {
  page: 'second-brain/projets/revue-atlas',
  [TITLE_FIELD]: 'Revue Atlas',
  meteo: 'orange',
  raison: 'Revue jeudi 14:00, chiffres à consolider',
  engagements: ['engagements/2026-12-09-budget-acme'],
};

function topicsFile(topics: readonly unknown[], overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ genere: GENERATED_AT, sujets: topics, ...overrides });
}

// @FollowsBlueprint test-pure-unit
describe('parseTopics', () => {
  it('reads the French keys of the state into the English shape', () => {
    expect(parseTopics(topicsFile([ATLAS_REVIEW]))).toStrictEqual({
      generatedAt: GENERATED_AT,
      topics: [
        {
          page: 'second-brain/projets/revue-atlas',
          title: 'Revue Atlas',
          weather: 'orange',
          reason: 'Revue jeudi 14:00, chiffres à consolider',
          commitmentPaths: ['engagements/2026-12-09-budget-acme'],
        },
      ],
    });
  });

  it('answers no topic when the state is missing or unreadable', () => {
    const empty = { generatedAt: null, topics: [] };
    expect(parseTopics(null)).toStrictEqual(empty);
    expect(parseTopics('{')).toStrictEqual(empty);
    expect(parseTopics(JSON.stringify({ genere: GENERATED_AT }))).toStrictEqual(empty);
    expect(parseTopics(topicsFile([], { sujets: 'Revue Atlas' }))).toStrictEqual(empty);
  });

  it('answers no date when the state does not say when it was written', () => {
    expect(parseTopics(topicsFile([ATLAS_REVIEW], { genere: undefined })).generatedAt).toBeNull();
    expect(parseTopics(topicsFile([ATLAS_REVIEW], { genere: '' })).generatedAt).toBeNull();
  });

  it('drops a topic without a page or a title and keeps the order of the state', () => {
    const topics = parseTopics(
      topicsFile([
        { ...ATLAS_REVIEW, page: '' },
        { ...ATLAS_REVIEW, page: undefined },
        { ...ATLAS_REVIEW, [TITLE_FIELD]: '' },
        { ...ATLAS_REVIEW, [TITLE_FIELD]: 4 },
        'Revue Atlas',
        { ...ATLAS_REVIEW, page: 'second-brain/projets/serre', [TITLE_FIELD]: 'Serre' },
        ATLAS_REVIEW,
      ]),
    );
    expect(topics.topics.map((topic) => topic.title)).toStrictEqual(['Serre', 'Revue Atlas']);
  });

  it('reads an unknown weather and an empty reason as none', () => {
    const topics = parseTopics(
      topicsFile([
        { ...ATLAS_REVIEW, meteo: 'vert', raison: '' },
        { ...ATLAS_REVIEW, meteo: 'rouge', raison: undefined },
        { ...ATLAS_REVIEW, meteo: 'gris', raison: 3 },
        { ...ATLAS_REVIEW, meteo: undefined },
      ]),
    );
    expect(topics.topics.map(({ weather, reason }) => ({ weather, reason }))).toStrictEqual([
      { weather: 'green', reason: null },
      { weather: 'red', reason: null },
      { weather: null, reason: null },
      { weather: null, reason: 'Revue jeudi 14:00, chiffres à consolider' },
    ]);
  });

  it('reads commitments without their markdown extension, and a non-list as none', () => {
    const topics = parseTopics(
      topicsFile([
        { ...ATLAS_REVIEW, engagements: ['engagements/a.md', 'engagements/b', 7] },
        { ...ATLAS_REVIEW, engagements: 'engagements/a' },
        { ...ATLAS_REVIEW, engagements: undefined },
      ]),
    );
    expect(topics.topics.map((topic) => topic.commitmentPaths)).toStrictEqual([
      ['engagements/a', 'engagements/b'],
      [],
      [],
    ]);
  });
});
