// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { SongsOffSpotifySheet } from './SongsOffSpotifySheet';

const TRACKS = [
  { key: 'song-a', songId: 'song-a', songTitle: 'Afterglow', trackTitle: null },
  { key: 'song-b:1', songId: 'song-b', songTitle: 'Mashup', trackTitle: 'Runaway Sun' },
];

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('the songs left out of the Spotify playlist', () => {
  it('says nothing when every song is on Spotify', () => {
    const { container } = render(<SongsOffSpotifySheet tracks={[]} />);
    expect(container.textContent).toBe('');
  });

  it('counts them, names a source track with its song on a tap, and closes', () => {
    render(<SongsOffSpotifySheet tracks={TRACKS} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    const count = screen.getByRole('button', { name: '2 not on Spotify' });
    expect(count.querySelector('svg[fill="#1ed760"]')).not.toBeNull();
    fireEvent.click(count);
    const sheet = screen.getByRole('dialog', { name: 'Not on Spotify' });
    expect(
      within(sheet)
        .getAllByRole('listitem')
        .map((item) => [...item.childNodes].map((line) => line.textContent)),
    ).toEqual([['Afterglow'], ['Runaway Sun', 'Mashup']]);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
