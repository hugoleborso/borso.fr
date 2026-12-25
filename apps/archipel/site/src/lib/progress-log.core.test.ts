import { IMPROVEMENT_TRACKS, PROGRESS_CARDS } from '@domain/cities/cities.types';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { selectSentenceLabelKey } from './game-labels.core';
import { describeProgressRecord } from './progress-log.core';

const PLAYED_KINDS = IMPROVEMENT_TRACKS.flatMap((track) => PROGRESS_CARDS[track]).filter(
  (kind) => kind !== 'science-victory-point' && kind !== 'politics-victory-point',
);

// @FollowsBlueprint test-pure-unit
describe('describeProgressRecord', () => {
  it('names a played card by its own sentence beside the piece it gives', () => {
    expect(
      describeProgressRecord({ type: 'play-progress-card', card: { kind: 'free-roads' } }),
    ).toStrictEqual({
      sentence: 'progress.free-roads',
      parts: [{ kind: 'icon', concept: 'action.place-road' }],
      filter: null,
    });
  });

  it('keeps the drawing of a card that gives no piece, and shows a card taken as one played', () => {
    const victim = { type: 'play-progress-card', card: { kind: 'spy', victim: 2 } } as const;
    expect(describeProgressRecord(victim).parts).toEqual([
      { kind: 'icon', concept: 'progress-card.spy' },
    ]);
    expect(
      describeProgressRecord({ type: 'take-progress-card', card: 'cheaper-city' }).parts,
    ).toEqual([
      { kind: 'icon', concept: 'action.take-progress-card' },
      { kind: 'icon', concept: 'action.place-city' },
    ]);
  });

  it.each(['fr', 'en'])('has one sentence of its own for every played card in %s', (lng) => {
    const keys = PLAYED_KINDS.map((kind) => selectSentenceLabelKey(`progress.${kind}`));
    expect(keys.filter((key) => !i18next.exists(key, { ns: 'log', lng }))).toEqual([]);
    const sentences = keys.map((key) => i18next.t(key, { ns: 'log', lng }));
    expect(new Set(sentences).size).toBe(PLAYED_KINDS.length);
  });
});
