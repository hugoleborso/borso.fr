// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { SpotifyPlaylistLink } from './SpotifyPlaylistLink';

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('the link to the Spotify playlist', () => {
  it('opens the playlist in a new tab from an icon with a name and no text', () => {
    render(<SpotifyPlaylistLink playlistId="playlist-1" />);
    const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Spotify playlist' });
    expect(link.href).toBe('https://open.spotify.com/playlist/playlist-1');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noreferrer noopener');
    expect(link.textContent).toBe('');
  });
});
