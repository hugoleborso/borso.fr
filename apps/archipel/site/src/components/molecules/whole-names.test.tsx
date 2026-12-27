// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { PlayerBadge } from './account/PlayerBadge';
import { projectPanels } from '@site/lib/game-screen.core';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { type SeatLook, selectCountsRoom } from '@site/lib/seat-strip.core';
import { LobbySeatRow } from './LobbySeatRow';
import { OfferAnswerButton } from './OfferAnswerButton';
import { SeatTile } from './SeatTile';

const LONGEST_NAME = 'W'.repeat(24);
const SOURCE_MODULES = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}']);
const [PANEL] = projectPanels(makeFixtureCache());

function drawOpenSeat(look: SeatLook): ReactNode {
  if (PANEL === undefined) throw new Error('no panel');
  return (
    <SeatTile
      seat={{ panel: PANEL, isOwn: false, isOpen: true }}
      name={LONGEST_NAME}
      label={LONGEST_NAME}
      look={look}
      room={selectCountsRoom([PANEL], look, false)}
      isCrowded={false}
      isStretched={false}
      isExpanded={false}
      detailId="detail"
      onPress={() => undefined}
    />
  );
}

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
    ['on the open seat of a phone', drawOpenSeat('open')],
    ['under the counts of a full row', drawOpenSeat('open-over-name')],
    ['on the seats of a wide table', drawOpenSeat('line')],
    [
      'on the answer to an offer',
      <OfferAnswerButton
        key="answer"
        answer={{ seat: 1, mark: 'waiting', counter: null, canConfirm: false }}
        name={LONGEST_NAME}
        paint={null}
        label={LONGEST_NAME}
        onPress={() => undefined}
      />,
    ],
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

const FILES_THAT_CUT_A_TEXT = [
  '../atoms/history/SegmentedTabs.tsx',
  './BotSeatRow.tsx',
  './LogLine.tsx',
  './groups/GroupGameItem.tsx',
  './groups/GroupRow.tsx',
  './replay/RecordLogLine.tsx',
  '../organisms/RulesViewer.tsx',
  '../organisms/VictoryScreen.tsx',
  '../organisms/account/ProfilePanel.tsx',
  '../organisms/history/GameSummaryScreen.tsx',
];

describe('the components that cut a text', () => {
  it('are the ones that cut a label or a name beside its cards, and no other', () => {
    const files = Object.keys(SOURCE_MODULES);
    const cutting = files.filter((file) =>
      /\b(truncate|line-clamp-\w+|text-ellipsis)\b/.test(
        readFileSync(new URL(file, import.meta.url), 'utf8'),
      ),
    );
    expect(files.length).toBeGreaterThan(50);
    expect(cutting.toSorted()).toStrictEqual(FILES_THAT_CUT_A_TEXT.toSorted());
  });
});
