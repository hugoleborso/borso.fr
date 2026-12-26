import { describe, expect, it, vi } from 'vitest';
import { readMenuEntryTarget } from './menu-entry.utils';

// @FollowsBlueprint test-pure-unit
describe('readMenuEntryTarget', () => {
  it('runs an action item when it is chosen', () => {
    const onSelect = vi.fn();
    expect(
      readMenuEntryTarget({ label: 'Rename', icon: 'edit', tone: 'default', onSelect }),
    ).toStrictEqual({ onAction: onSelect });
  });

  it('opens a link item in a new tab, without telling the page it came from', () => {
    expect(
      readMenuEntryTarget({
        label: 'Google',
        icon: 'google',
        tone: 'default',
        href: 'https://calendar.google.com/',
        opensInNewTab: true,
      }),
    ).toStrictEqual({
      href: 'https://calendar.google.com/',
      target: '_blank',
      rel: 'noreferrer noopener',
    });
  });

  it('opens a link item in place when asked to', () => {
    expect(
      readMenuEntryTarget({
        label: 'File',
        icon: 'download',
        tone: 'default',
        href: '/calendar',
        opensInNewTab: false,
      }),
    ).toStrictEqual({ href: '/calendar' });
  });

  it.each([null, 'Band › Spotify'])('keeps a dimmed item from being chosen, hint %s', (hint) => {
    expect(
      readMenuEntryTarget({ label: 'Playlist', icon: 'music', tone: 'default', hint }),
    ).toStrictEqual({ isDisabled: true });
  });
});
