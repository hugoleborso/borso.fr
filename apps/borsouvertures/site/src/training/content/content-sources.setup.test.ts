import { describe, expect, it } from 'vitest';
import {
  readEndgameLessonsSourceRequest,
  readPatternsSourceRequest,
  readStrategySourceRequest,
  readWordsSourceRequest,
  WrittenContentMissingError,
} from './content-sources.setup';

// @FollowsBlueprint test-pure-unit
describe('the written content sources', () => {
  it('reads the strategy cards of the content file', async () => {
    const source = await readStrategySourceRequest();
    const cards = source.listCards();
    expect(cards.length).toBeGreaterThanOrEqual(40);
    expect(new Set(cards.map((card) => card.skill))).toEqual(new Set(['strategy']));
  });

  it('reads the position type cards of the content file', async () => {
    const source = await readPatternsSourceRequest();
    const cards = source.listCards();
    expect(cards.length).toBeGreaterThanOrEqual(48);
    expect(new Set(cards.map((card) => card.skill))).toEqual(new Set(['patterns']));
  });

  it('reads the word cards of the content file', async () => {
    const source = await readWordsSourceRequest();
    const cards = source.listCards();
    expect(cards.length).toBeGreaterThanOrEqual(100);
    expect(new Set(cards.map((card) => card.skill))).toEqual(new Set(['words']));
  });

  it('reads the endgame lesson cards of the content file', async () => {
    const source = await readEndgameLessonsSourceRequest();
    const cards = source.listCards();
    expect(cards.length).toBeGreaterThanOrEqual(50);
    expect(new Set(cards.map((card) => card.skill))).toEqual(new Set(['endgames']));
  });

  it('names the file a build left out', () => {
    expect(new WrittenContentMissingError('words.json').message).toBe(
      'content/training/words.json is not in this build',
    );
  });

  it('answers the same request each time a screen reads it', () => {
    expect(readStrategySourceRequest()).toBe(readStrategySourceRequest());
    expect(readPatternsSourceRequest()).toBe(readPatternsSourceRequest());
    expect(readWordsSourceRequest()).toBe(readWordsSourceRequest());
    expect(readEndgameLessonsSourceRequest()).toBe(readEndgameLessonsSourceRequest());
  });
});
