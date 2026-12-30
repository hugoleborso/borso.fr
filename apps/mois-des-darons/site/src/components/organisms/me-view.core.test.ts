import { describe, expect, it } from 'vitest';
import { canBeAlerted, parseMeView, selectMePlace, selectPanelBesideMe } from './me-view.core';

// @FollowsBlueprint test-pure-unit
describe('parseMeView', () => {
  it.each(['me', 'team', 'assistant'] as const)('reads the place of %s back', (view) => {
    expect(parseMeView(selectMePlace(view), true)).toBe(view);
  });

  it('opens the page of the member for anybody who is no admin', () => {
    expect(parseMeView(selectMePlace('team'), false)).toBe('me');
    expect(parseMeView(selectMePlace('assistant'), false)).toBe('assistant');
  });

  it('opens the page of the member for a view it does not know', () => {
    expect(parseMeView({ screen: 'me', view: 'garage' }, true)).toBe('me');
  });
});

describe('selectPanelBesideMe', () => {
  it('fills a wide screen with the team for an admin, with the assistants for a member', () => {
    expect(selectPanelBesideMe('me', true)).toBe('team');
    expect(selectPanelBesideMe('me', false)).toBe('assistant');
  });

  it('keeps the panel that was opened', () => {
    expect(selectPanelBesideMe('team', true)).toBe('team');
    expect(selectPanelBesideMe('assistant', true)).toBe('assistant');
  });
});

describe('canBeAlerted', () => {
  it('offers the alerts of the votes to an admin until the month is over', () => {
    expect(canBeAlerted(true, 'before')).toBe(true);
    expect(canBeAlerted(true, 'running')).toBe(true);
    expect(canBeAlerted(true, 'over')).toBe(false);
    expect(canBeAlerted(false, 'running')).toBe(false);
  });
});
