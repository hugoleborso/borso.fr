import { describe, expect, it } from 'vitest';
import { describeSongLinksPanel } from './song-links-panel.core';

// @FollowsBlueprint test-pure-unit
describe('describeSongLinksPanel', () => {
  it('offers a choice from two links on', () => {
    expect(describeSongLinksPanel(['deezer', 'spotify'], 1)).toEqual({
      shownIndex: 1,
      shownLink: 'spotify',
      isChoiceShown: true,
    });
    expect(describeSongLinksPanel(['deezer'], 0).isChoiceShown).toBe(false);
  });

  it('falls back to the first link once the picked one is gone, and shows none of none', () => {
    expect(describeSongLinksPanel(['deezer'], 1)).toMatchObject({
      shownIndex: 0,
      shownLink: 'deezer',
    });
    expect(describeSongLinksPanel([], 0).shownLink).toBeUndefined();
  });
});
