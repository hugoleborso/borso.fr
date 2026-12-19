import { describe, expect, it } from 'vitest';
import { PATH_BY_TAB, selectActiveTab, selectAppTabState } from './app-tabs.core';

// @FollowsBlueprint test-pure-unit
describe('selectActiveTab', () => {
  it('lights Course on the home page and the registration screens while no race is live', () => {
    expect(selectActiveTab('spectator', false)).toBe('course');
    expect(selectActiveTab('shotgun', false)).toBe('course');
    expect(selectActiveTab('payment', true)).toBe('course');
  });

  it('lights Live on the home page while the edition is racing, and on a runner sheet', () => {
    expect(selectActiveTab('spectator', true)).toBe('live');
    expect(selectActiveTab('runner', false)).toBe('live');
  });

  it('lights Compte on the account, team, receipt and organiser screens', () => {
    expect(selectActiveTab('account', false)).toBe('account');
    expect(selectActiveTab('team-join', false)).toBe('account');
    expect(selectActiveTab('admin', true)).toBe('account');
  });

  it('lights Archives on the archives and nothing on a page off the map', () => {
    expect(selectActiveTab('archives', false)).toBe('archives');
    expect(selectActiveTab('archived-race', false)).toBe('archives');
    expect(selectActiveTab('not-found', true)).toBeNull();
    expect(selectActiveTab('privacy', false)).toBeNull();
  });
});

describe('PATH_BY_TAB', () => {
  it('sends Live to the home page, which shows the live race of the current edition while it runs', () => {
    expect(PATH_BY_TAB.live).toBe('/');
    expect(PATH_BY_TAB.account).toBe('/compte');
  });
});

describe('selectAppTabState', () => {
  it('marks only the active tab', () => {
    expect(selectAppTabState('live', 'live')).toBe('active');
    expect(selectAppTabState('live', 'course')).toBe('inactive');
    expect(selectAppTabState(null, 'course')).toBe('inactive');
  });
});
