// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { InstrumentsList } from './InstrumentsList';
import { SetlistOrderList } from './SetlistOrderList';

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

// @FollowsBlueprint test-component-render
it.each([
  ['instrument', drawInstruments],
  ['song', drawSetlistOrder],
])(
  'stores a dropped %s, and shows it in place before the given rows follow',
  async (_name, draw) => {
    const onReorder = vi.fn();
    render(draw(onReorder));
    placeRowsInAColumn();
    const [handle] = screen.getAllByRole('button', { name: 'Drag to reorder' });
    handle?.focus();

    for (const code of ['Space', 'ArrowDown', 'Space']) {
      await act(async () => {
        handle?.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }

    expect(onReorder).toHaveBeenCalledExactlyOnceWith(['Drums', 'Bass', 'Voice']);
    const shown = [...document.querySelectorAll('li')].map((row) => row.textContent);
    expect(shown.map((text) => NAMES.find((name) => text.includes(name)))).toEqual([
      'Drums',
      'Bass',
      'Voice',
    ]);
  },
);
