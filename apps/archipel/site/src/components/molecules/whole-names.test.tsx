import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { PlayerBadge } from './account/PlayerBadge';
import { LobbySeatRow } from './LobbySeatRow';

const LONGEST_NAME = 'W'.repeat(24);

// @FollowsBlueprint test-component-render
afterEach(() => {
  document.body.replaceChildren();
});

describe('a name too long for its line', () => {
  it.each<readonly [string, ReactNode]>([
    [
      'in the lobby',
      <LobbySeatRow
        key="lobby"
        name={LONGEST_NAME}
        colour="red"
        botLevel={null}
        presence="connected"
        isHost
        isOwn
      />,
    ],
    ['on the account', <PlayerBadge key="account" nickname={LONGEST_NAME} colour="red" isGuest />],
  ])('wraps and is never cut %s', (_place, element) => {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() => root.render(element));
    const name = [...container.querySelectorAll('span')].find(
      (span) => span.textContent === LONGEST_NAME && span.children.length === 0,
    );
    expect(name?.className.split(' ')).toContain('wrap-anywhere');
    expect(name?.className).not.toMatch(/truncate|line-clamp/);
    act(() => root.unmount());
  });
});
