import { describe, expect, it } from 'vitest';
import {
  canGoBackInHistory,
  composeScreenPath,
  parseScreen,
  readHistoryDepth,
  readNavigationSnapshot,
  selectNavigationTab,
  selectDirection,
} from './navigation.core';

// @FollowsBlueprint test-pure-unit
describe('parseScreen', () => {
  it('reads the fixed screens', () => {
    expect(parseScreen('/')).toEqual({ name: 'home' });
    expect(parseScreen('/new')).toEqual({ name: 'create-rules' });
    expect(parseScreen('/new/seats')).toEqual({ name: 'create-seats' });
  });

  it('opens a game from its code, in any case', () => {
    expect(parseScreen('/kx7pq')).toEqual({ name: 'game', code: 'KX7PQ' });
    expect(parseScreen('/KX7PQ/')).toEqual({ name: 'game', code: 'KX7PQ' });
  });

  it('answers not found for any other path, and keeps the path it was given', () => {
    expect(parseScreen('/KX7P')).toEqual({ name: 'not-found', path: '/KX7P' });
    expect(parseScreen('/history/KX7P')).toEqual({ name: 'not-found', path: '/history/KX7P' });
    expect(parseScreen('/history/KX7PQ/other')).toEqual({
      name: 'not-found',
      path: '/history/KX7PQ/other',
    });
    expect(parseScreen('/nowhere/at/all/')).toEqual({ name: 'not-found', path: '/nowhere/at/all' });
    expect(parseScreen('/ZZ')).toEqual({ name: 'not-found', path: '/ZZ' });
    expect(parseScreen('/groups/a/b')).toEqual({ name: 'not-found', path: '/groups/a/b' });
  });

  it('hands a group link whose identifier is cut or invalid to the group screen, which says the group does not exist', () => {
    expect(parseScreen('/groups/not-a-group')).toEqual({ name: 'group', groupId: 'not-a-group' });
    expect(parseScreen('/groups/0b6f3f43-9f1e-4f43-9a2c-3c1f2f0f9a1')).toEqual({
      name: 'group',
      groupId: '0b6f3f43-9f1e-4f43-9a2c-3c1f2f0f9a1',
    });
  });

  it('reads the account, settings, history and groups screens', () => {
    expect(parseScreen('/account', '?verify=abc')).toEqual({
      name: 'account',
      search: '?verify=abc',
    });
    expect(parseScreen('/account/')).toEqual({ name: 'account', search: '' });
    expect(parseScreen('/settings')).toEqual({ name: 'settings' });
    expect(parseScreen('/history')).toEqual({ name: 'history' });
    expect(parseScreen('/groups')).toEqual({ name: 'groups' });
  });

  it('reads a finished game, its statistics and its replay from its code', () => {
    expect(parseScreen('/history/kx7pq')).toEqual({ name: 'game-summary', code: 'KX7PQ' });
    expect(parseScreen('/history/KX7PQ/stats')).toEqual({ name: 'statistics', code: 'KX7PQ' });
    expect(parseScreen('/history/KX7PQ/replay')).toEqual({ name: 'replay', code: 'KX7PQ' });
  });

  it('reads a group from its identifier', () => {
    const groupId = '0b6f3f43-9f1e-4f43-9a2c-3c1f2f0f9a10';
    expect(parseScreen(`/groups/${groupId}`)).toEqual({ name: 'group', groupId });
  });
});

describe('selectNavigationTab', () => {
  it('lights the tab of the four top screens and none elsewhere', () => {
    expect(selectNavigationTab({ name: 'home' })).toBe('home');
    expect(selectNavigationTab({ name: 'not-found', path: '/ZZ' })).toBeNull();
    expect(selectNavigationTab({ name: 'groups' })).toBe('groups');
    expect(selectNavigationTab({ name: 'history' })).toBe('history');
    expect(selectNavigationTab({ name: 'settings' })).toBe('settings');
    expect(selectNavigationTab({ name: 'game', code: 'KX7PQ' })).toBeNull();
  });
});

describe('composeScreenPath', () => {
  it('writes the path each screen parses back from', () => {
    expect(composeScreenPath({ name: 'home' })).toBe('/');
    expect(composeScreenPath({ name: 'not-found', path: '/nowhere/at/all' })).toBe(
      '/nowhere/at/all',
    );
    expect(composeScreenPath({ name: 'create-rules' })).toBe('/new');
    expect(composeScreenPath({ name: 'create-seats' })).toBe('/new/seats');
    expect(composeScreenPath({ name: 'game', code: 'KX7PQ' })).toBe('/KX7PQ');
    const screens = [
      { name: 'account', search: '?reset=abc' },
      { name: 'settings' },
      { name: 'history' },
      { name: 'game-summary', code: 'KX7PQ' },
      { name: 'statistics', code: 'KX7PQ' },
      { name: 'replay', code: 'KX7PQ' },
      { name: 'groups' },
      { name: 'group', groupId: '0b6f3f43-9f1e-4f43-9a2c-3c1f2f0f9a10' },
      { name: 'not-found', path: '/nowhere/at/all' },
    ] as const;
    for (const screen of screens) {
      const [pathname = '', query = ''] = composeScreenPath(screen).split('?');
      expect(parseScreen(pathname, query === '' ? '' : `?${query}`)).toEqual(screen);
    }
  });
});

describe('readHistoryDepth', () => {
  it('reads a positive whole depth and zero for anything else', () => {
    expect(readHistoryDepth({ depth: 2 })).toBe(2);
    expect(readHistoryDepth({ depth: -1 })).toBe(0);
    expect(readHistoryDepth({ depth: 1.5 })).toBe(0);
    expect(readHistoryDepth({ depth: '2' })).toBe(0);
    expect(readHistoryDepth({})).toBe(0);
    expect(readHistoryDepth(null)).toBe(0);
    expect(readHistoryDepth('state')).toBe(0);
  });
});

describe('selectDirection', () => {
  it('moves forward deeper, backward shallower, and not at all otherwise', () => {
    expect(selectDirection(1, 2)).toBe('forward');
    expect(selectDirection(2, 1)).toBe('backward');
    expect(selectDirection(1, 1)).toBe('none');
  });
});

describe('readNavigationSnapshot', () => {
  it('joins the screen, the depth and the direction', () => {
    expect(readNavigationSnapshot({ pathname: '/new', search: '' }, { depth: 1 }, 0)).toEqual({
      screen: { name: 'create-rules' },
      depth: 1,
      direction: 'forward',
    });
  });
});

describe('canGoBackInHistory', () => {
  it('goes back only above the first entry', () => {
    expect(canGoBackInHistory(1)).toBe(true);
    expect(canGoBackInHistory(0)).toBe(false);
  });
});
