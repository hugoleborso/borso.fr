import { describe, expect, it } from 'vitest';
import { PosterRefusal } from '../../routes/concerts/concert-public-page.core';
import { describePosterPanel } from './concert-poster-panel.core';

// @FollowsBlueprint test-pure-unit
describe('describePosterPanel', () => {
  const NO_POSTER = {
    posterUrl: null,
    fileRefusal: null,
    sendError: null,
    isSending: false,
    isOnline: true,
  };

  it('offers a first poster, then its replacement', () => {
    expect(describePosterPanel(NO_POSTER)).toEqual({
      chooseKey: 'sessions.posterAdd',
      isChooseDisabled: false,
      refusalKey: null,
    });
    expect(describePosterPanel({ ...NO_POSTER, posterUrl: '/poster' }).chooseKey).toBe(
      'sessions.posterReplace',
    );
  });

  it('takes no file while one is sent, nor without the network', () => {
    expect(describePosterPanel({ ...NO_POSTER, isSending: true }).isChooseDisabled).toBe(true);
    expect(describePosterPanel({ ...NO_POSTER, isOnline: false }).isChooseDisabled).toBe(true);
  });

  it('says why the chosen file was refused, before the refusal of an earlier sending', () => {
    const sendError = new PosterRefusal('sessions.posterWrongType');
    expect(describePosterPanel({ ...NO_POSTER, sendError }).refusalKey).toBe(
      'sessions.posterWrongType',
    );
    expect(
      describePosterPanel({ ...NO_POSTER, sendError, fileRefusal: 'sessions.posterTooLarge' })
        .refusalKey,
    ).toBe('sessions.posterTooLarge');
  });

  it('leaves any other failure to the notice', () => {
    expect(describePosterPanel({ ...NO_POSTER, sendError: new Error('down') }).refusalKey).toBe(
      null,
    );
  });
});
