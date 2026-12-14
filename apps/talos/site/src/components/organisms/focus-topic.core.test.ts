import { describe, expect, it } from 'vitest';
import { matchFocusTopics, selectTopicOpenTodos } from './focus-topic.core';

const ATLAS = { page: 'second-brain/projets/revue-atlas', title: 'Revue Atlas' };
const SERRE = { page: 'second-brain/projets/serre', title: 'Serre' };

// @FollowsBlueprint test-pure-unit
describe('matchFocusTopics', () => {
  it('matches a focus item to the first topic of the same title, folded', () => {
    expect(
      matchFocusTopics(
        [{ title: ' revue atlas ' }, { title: 'Révue Atlas' }, { title: 'Revue Atlas 2' }],
        [SERRE, ATLAS, { ...ATLAS, page: 'second-brain/projets/doublon' }],
      ),
    ).toStrictEqual([
      { item: { title: ' revue atlas ' }, topic: ATLAS },
      { item: { title: 'Révue Atlas' }, topic: ATLAS },
      { item: { title: 'Revue Atlas 2' }, topic: null },
    ]);
  });

  it('matches an item carrying a topic by that page only, never by its title', () => {
    expect(
      matchFocusTopics(
        [
          { title: 'Autre nom', topic: ATLAS.page },
          { title: 'Serre', topic: 'second-brain/projets/disparu' },
        ],
        [SERRE, ATLAS],
      ),
    ).toStrictEqual([
      { item: { title: 'Autre nom', topic: ATLAS.page }, topic: ATLAS },
      { item: { title: 'Serre', topic: 'second-brain/projets/disparu' }, topic: null },
    ]);
  });

  it('drops items without a title, then keeps eight at most, in rank order', () => {
    expect(
      matchFocusTopics(
        [
          { title: '  ' },
          { title: 'Un' },
          { title: 'Deux' },
          { title: 'Trois' },
          { title: 'Quatre' },
          { title: 'Cinq' },
          { title: 'Six' },
          { title: 'Sept' },
          { title: 'Huit' },
          { title: 'Neuf' },
        ],
        [],
      ).map((matched) => matched.item.title),
    ).toStrictEqual(['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit']);
  });
});

describe('selectTopicOpenTodos', () => {
  it('keeps the open todos of the topic only', () => {
    const open = { done: false, topic: ATLAS.page };
    expect(
      selectTopicOpenTodos(ATLAS.page, [
        open,
        { done: true, topic: ATLAS.page },
        { done: false, topic: SERRE.page },
        { done: false },
      ]),
    ).toStrictEqual([open]);
  });
});
