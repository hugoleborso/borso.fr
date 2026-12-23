import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { VoteClosePanel } from './VoteClosePanel';

const SONGS = ['One', 'Two', 'Three'].map((title) => ({ id: title, title, artist: 'Band' }));
const SONGS_BY_ID = new Map(SONGS.map((song) => [song.id, song]));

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
        songsById={SONGS_BY_ID}
        addableSongs={SONGS}
        targetSongCount={1}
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
    expect(onClose).toHaveBeenCalledExactlyOnceWith(['One', 'Two', 'Three']);
  });
});
