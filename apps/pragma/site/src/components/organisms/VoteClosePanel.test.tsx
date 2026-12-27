// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { JSX } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { indexRows } from '../../lib/found-row.utils';
import { VoteClosePanel } from './VoteClosePanel';

const SONGS = ['One', 'Two', 'Three'].map((title) => ({ id: title, title, artist: 'Band' }));
const SONGS_BY_ID = indexRows(SONGS);
const ITEMS_HELD = [{ id: 'entry-1', songId: 'One' }];

// @FollowsBlueprint test-component-render
describe('VoteClosePanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('splits kept and left-out songs in two counted tabs, with confirm and the warning on both', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <VoteClosePanel
        proposal={[
          { songId: 'One', points: 3, voterCount: 1, pointsByMember: {} },
          { songId: 'Two', points: 3, voterCount: 1, pointsByMember: {} },
        ]}
        tallies={[
          { songId: 'One', points: 3, voterCount: 1, pointsByMember: {} },
          { songId: 'Two', points: 3, voterCount: 1, pointsByMember: {} },
        ]}
        songsById={SONGS_BY_ID}
        addableSongs={SONGS}
        targetSongCount={1}
        itemsHeld={ITEMS_HELD}
        itemsRefused={[]}
        isClosing={false}
        onClose={onClose}
        onCancel={vi.fn()}
      />,
    );
    const tooMany = 'Too many songs, because of ties. Remove the extra ones.';
    expect(screen.getAllByRole('list')).toHaveLength(1);
    expect(screen.queryByText('Three')).toBeNull();
    expect(screen.getByText(tooMany)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Left out (1)' }));
    expect(within(screen.getByRole('list')).getByText('Three')).toBeTruthy();
    expect(screen.queryByText('One')).toBeNull();
    expect(screen.getByText(tooMany)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Add a song' }));
    expect(screen.getByRole('tab', { name: 'Kept (3)' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Make this the setlist' }));
    expect(onClose).toHaveBeenCalledExactlyOnceWith({
      songIds: ['One', 'Two', 'Three'],
      itemsSeen: ITEMS_HELD,
    });
  });

  it('counts, lists and sends only the kept songs that are still there', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const drawPanel = (songs: typeof SONGS): JSX.Element => (
      <VoteClosePanel
        proposal={[{ songId: 'One', points: 3, voterCount: 1, pointsByMember: {} }]}
        tallies={[{ songId: 'One', points: 3, voterCount: 1, pointsByMember: {} }]}
        songsById={indexRows(songs)}
        addableSongs={songs}
        targetSongCount={2}
        itemsHeld={ITEMS_HELD}
        itemsRefused={[]}
        isClosing={false}
        onClose={onClose}
        onCancel={vi.fn()}
      />
    );
    const { rerender } = render(drawPanel(SONGS));
    await user.click(screen.getByRole('tab', { name: 'Left out (2)' }));
    await user.click(screen.getAllByRole('button', { name: 'Add a song' })[0] ?? document.body);
    expect(screen.getByRole('tab', { name: 'Kept (2)' })).toBeTruthy();
    rerender(drawPanel(SONGS.filter(({ id }) => id !== 'Two')));
    await user.click(screen.getByRole('tab', { name: 'Kept (1)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Make this the setlist' }));
    expect(onClose).toHaveBeenCalledExactlyOnceWith({ songIds: ['One'], itemsSeen: ITEMS_HELD });
  });

  it('wraps a long title in both tabs, gives the buttons a line of their own, and lets nothing slide under the tabs', async () => {
    const user = userEvent.setup();
    render(
      <VoteClosePanel
        proposal={[{ songId: 'One', points: 3, voterCount: 1, pointsByMember: {} }]}
        tallies={[{ songId: 'One', points: 3, voterCount: 1, pointsByMember: {} }]}
        songsById={SONGS_BY_ID}
        addableSongs={SONGS}
        targetSongCount={1}
        itemsHeld={ITEMS_HELD}
        itemsRefused={[]}
        isClosing={false}
        onClose={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    const kept = screen.getByText('One');
    expect(kept.classList.contains('break-words')).toBe(true);
    expect(kept.closest('li')?.classList.contains('flex-wrap')).toBe(true);
    expect(screen.getByRole('tablist').closest('.-mt-4')).toBeNull();
    expect(screen.getByRole('list').closest('.sm\\:px-9')).not.toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Left out (2)' }));
    expect(screen.getByText('Two').classList.contains('break-words')).toBe(true);
  });

  it('leaves a finger on a row to the scroll of the list, and drags by the grip alone', () => {
    render(
      <VoteClosePanel
        proposal={[{ songId: 'One', points: 3, voterCount: 1, pointsByMember: {} }]}
        tallies={[{ songId: 'One', points: 3, voterCount: 1, pointsByMember: {} }]}
        songsById={SONGS_BY_ID}
        addableSongs={SONGS}
        targetSongCount={1}
        itemsHeld={ITEMS_HELD}
        itemsRefused={[]}
        isClosing={false}
        onClose={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole('listitem').className).not.toContain('touch-none');
    expect(screen.getByLabelText('Reorder').className).toContain('touch-none');
  });
});
