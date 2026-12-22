import { describe, expect, it } from 'vitest';
import { buildContentText, buildOrderedChoices, buildStillBoard } from './written-choice.core';

// @FollowsBlueprint test-pure-unit
describe('the parts of a written card', () => {
  it('wraps a text written in the content files', () => {
    expect(buildContentText({ en: 'Pin', fr: 'Clouage' })).toEqual({
      kind: 'content',
      text: { en: 'Pin', fr: 'Clouage' },
    });
  });

  it('keeps each choice id beside its label, in the stable order of the key', () => {
    const choices = ['one', 'two', 'three'].map((id) => ({ id, text: { en: id, fr: `${id}-fr` } }));
    expect(buildOrderedChoices(choices, 'other key')).toEqual(
      ['three', 'two', 'one'].map((id) => ({
        id,
        label: { kind: 'content', text: { en: id, fr: `${id}-fr` } },
      })),
    );
  });

  it('draws the example as it stands, with its pieces and no move played before it', () => {
    expect(
      buildStillBoard({
        fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
        orientation: 'black',
        highlight: ['e4'],
      }),
    ).toEqual({
      fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
      orientation: 'black',
      introMoveUci: null,
      arePiecesHidden: false,
    });
  });
});
