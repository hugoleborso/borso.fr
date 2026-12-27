// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { indexRows } from '../../lib/found-row.utils';
import { InstrumentsList } from './InstrumentsList';
import { SetlistOrderList } from './SetlistOrderList';
import { VoteClosePanel } from './VoteClosePanel';

const ROW_HEIGHT_PX = 60;
const NAMES = ['Bass', 'Drums', 'Voice'];

type DrawList = (onReorder: (ids: readonly string[]) => void) => JSX.Element;

const drawInstruments: DrawList = (onReorder) => (
  <InstrumentsList
    rows={NAMES.map((name) => ({ id: name, name, icon: 'bass', familyLabel: '' }))}
    listLabel="Instruments"
    dragHandleLabel="Drag to reorder"
    deleteLabel="Delete"
    onSelect={() => undefined}
    onDelete={() => undefined}
    onReorder={onReorder}
  />
);

const drawSetlistOrder: DrawList = (onReorder) => (
  <SetlistOrderList
    rows={NAMES.map((title) => ({
      id: title,
      kind: 'song',
      title,
      durationSeconds: null,
      entryEnergy: null,
      songEnergy: null,
    }))}
    pinnedArea={null}
    onReorder={onReorder}
    onEnergyChange={() => undefined}
  />
);

function placeRowsInAColumn(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function placeRow(
    this: Element,
  ) {
    const row = this.closest('li');
    const index = row === null ? 0 : [...document.querySelectorAll('li')].indexOf(row);
    return DOMRect.fromRect({ y: index * ROW_HEIGHT_PX, width: 300, height: ROW_HEIGHT_PX });
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function dropTheFirstRowSecond(handleName: string): Promise<void> {
  placeRowsInAColumn();
  const [handle] = screen.getAllByRole('button', { name: handleName });
  handle?.focus();
  for (const code of ['Space', 'ArrowDown', 'Space']) {
    await act(async () => {
      handle?.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

const ITEMS_HELD = [{ id: 'break-1', label: 'Bar' }];

function readShownNames(): (string | undefined)[] {
  const shown = [...document.querySelectorAll('li')].map((row) => row.textContent);
  return shown.map((text) => NAMES.find((name) => text.includes(name)));
}

// @FollowsBlueprint test-component-render
it.each([
  ['instrument', drawInstruments],
  ['song', drawSetlistOrder],
])(
  'stores a dropped %s, and shows it in place before the given rows follow',
  async (_name, draw) => {
    const onReorder = vi.fn();
    render(draw(onReorder));

    await dropTheFirstRowSecond('Drag to reorder');

    expect(onReorder).toHaveBeenCalledExactlyOnceWith(['Drums', 'Bass', 'Voice']);
    expect(readShownNames()).toEqual(['Drums', 'Bass', 'Voice']);
  },
);

it('closes a vote on the order its songs were dropped in', async () => {
  const onClose = vi.fn();
  render(
    <VoteClosePanel
      proposal={NAMES.map((songId) => ({ songId, points: 1, voterCount: 1, pointsByMember: {} }))}
      tallies={NAMES.map((songId) => ({ songId, points: 1, voterCount: 1, pointsByMember: {} }))}
      songsById={indexRows(NAMES.map((title) => ({ id: title, title, artist: '' })))}
      addableSongs={[]}
      targetSongCount={NAMES.length}
      itemsHeld={ITEMS_HELD}
      itemsRefused={[]}
      isClosing={false}
      onClose={onClose}
      onCancel={() => undefined}
    />,
  );

  await dropTheFirstRowSecond('Reorder');
  fireEvent.click(screen.getByRole('button', { name: 'Make this the setlist' }));

  expect(readShownNames()).toEqual(['Drums', 'Bass', 'Voice']);
  expect(onClose).toHaveBeenCalledExactlyOnceWith({
    songIds: ['Drums', 'Bass', 'Voice'],
    itemsSeen: ITEMS_HELD,
  });
});
