import { describe, expect, it } from 'vitest';
import { dropLinksAndMarks, readTitleText } from './plain-text.core';

// @FollowsBlueprint test-pure-unit
describe('plain text', () => {
  it('keeps the words of a Markdown link and drops the marks around words', () => {
    expect(dropLinksAndMarks('**Un** `mot` et [Alice](/a) puis [Bob](/b)')).toBe(
      'Un mot et Alice puis Bob',
    );
    expect(dropLinksAndMarks('[](/a)rien')).toBe('rien');
  });

  it('reads a title with the name of the page in place of its path, or with the name written', () => {
    expect(
      readTitleText('Point **R&D** avec [[second-brain/personnes/alice-martin]] sur la serre'),
    ).toBe('Point R&D avec Alice Martin sur la serre');
    expect(readTitleText('Point avec [[second-brain/personnes/alice-martin|Alice]]')).toBe(
      'Point avec Alice',
    );
  });
});
