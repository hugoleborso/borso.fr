// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { SongsOffSpotifySheet } from './SongsOffSpotifySheet';

const SONGS = [
  { id: 'song-a', title: 'Afterglow' },
  { id: 'song-b', title: 'Runaway Sun' },
];

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('the songs left out of the Spotify playlist', () => {
  it('says nothing when every song is on Spotify', () => {
    const { container } = render(<SongsOffSpotifySheet songs={[]} />);
    expect(container.textContent).toBe('');
  });

  it('counts them, lists their titles on a tap, and closes', () => {
    render(<SongsOffSpotifySheet songs={SONGS} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    const count = screen.getByRole('button', { name: '2 not on Spotify' });
    expect(count.querySelector('svg[fill="#1ed760"]')).not.toBeNull();
    fireEvent.click(count);
    const sheet = screen.getByRole('dialog', { name: 'Not on Spotify' });
    expect(
      within(sheet)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Afterglow', 'Runaway Sun']);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
