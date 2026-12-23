import { describe, expect, it } from 'vitest';
import { isInstallOfferGivingWay, selectActiveTab, SHELL_TABS } from './navigation-active.core';

// @FollowsBlueprint test-pure-unit
describe('selectActiveTab', () => {
  it('lights Home up on the start screen only', () => {
    expect(selectActiveTab('/app')).toBe('home');
    expect(selectActiveTab('/')).toBeNull();
    expect(selectActiveTab('/sessions')).toBe('sessions');
  });

  it.each([
    ['/sessions', 'sessions'],
    ['/sessions/7', 'sessions'],
    ['/setlists', 'setlists'],
    ['/setlists/3/vote', 'setlists'],
    ['/catalog', 'songs'],
    ['/catalog/3/edit', 'songs'],
    ['/band', 'band'],
    ['/tasks', 'band'],
    ['/members', 'band'],
    ['/instruments', 'band'],
    ['/bars', 'band'],
    ['/compos', 'band'],
    ['/compos/song-1/sketch', 'band'],
    ['/inspirations', 'band'],
    ['/improvements', 'band'],
    ['/account', 'band'],
  ] as const)('lights the tab holding %s up', (pathname, tabId) => {
    expect(selectActiveTab(pathname)).toBe(tabId);
  });

  it('matches whole path segments, not a prefix of a word', () => {
    expect(selectActiveTab('/sessionsarchive')).toBeNull();
  });

  it('lights no tab up on a path no tab holds', () => {
    expect(selectActiveTab('/vote')).toBeNull();
  });

  it('declares the five tabs in order', () => {
    expect(SHELL_TABS.map((tab) => tab.to)).toEqual([
      '/app',
      '/sessions',
      '/setlists',
      '/catalog',
      '/band',
    ]);
  });

  it('marks the section a page was opened from when it carries a return path', () => {
    expect(selectActiveTab('/setlists/s1/order', '/sessions/p1')).toBe('sessions');
    expect(selectActiveTab('/setlists/s1/order', null)).toBe('setlists');
  });
});

describe('isInstallOfferGivingWay', () => {
  it('gives the room of the offer to the player, on the links tab of a song only', () => {
    expect(isInstallOfferGivingWay({ pathname: '/catalog/7', search: '?tab=links' })).toBe(true);
    expect(isInstallOfferGivingWay({ pathname: '/catalog/7/', search: '?tab=links' })).toBe(true);
    expect(isInstallOfferGivingWay({ pathname: '/catalog/7', search: '?tab=notes' })).toBe(false);
    expect(isInstallOfferGivingWay({ pathname: '/catalog/7', search: '' })).toBe(false);
    expect(isInstallOfferGivingWay({ pathname: '/catalog', search: '?tab=links' })).toBe(false);
    expect(isInstallOfferGivingWay({ pathname: '/catalog/7/edit', search: '?tab=links' })).toBe(
      false,
    );
    expect(isInstallOfferGivingWay({ pathname: '/x/catalog/7', search: '?tab=links' })).toBe(false);
  });
});
