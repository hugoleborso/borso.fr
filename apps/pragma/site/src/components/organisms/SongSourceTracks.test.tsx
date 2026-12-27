// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SourceTrack } from '@domain/source-track.core';
import '../../i18n/i18n.setup';
import { SongSourceTracks } from './SongSourceTracks';

const THUNDERSTRUCK: SourceTrack = {
  deezerTrackId: '92720046',
  deezerAlbumId: null,
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: [],
  spotifyTrackId: '57bgtoPSgt236HzfBOd8kj',
  spotifyCheckedAt: null,
};
const WATI_BY_NIGHT: SourceTrack = {
  ...THUNDERSTRUCK,
  deezerTrackId: '3135556',
  title: 'Wati by Night',
  artist: "Sexion D'Assaut",
  durationSeconds: null,
  spotifyTrackId: null,
};

function listRowTexts(): (string | null)[] {
  return screen
    .getAllByRole('listitem')
    .map((row) => row.querySelector('button')?.textContent ?? null);
}

// @FollowsBlueprint test-component-render
describe('SongSourceTracks', () => {
  afterEach(cleanup);

  it('lists each track in order, with the duration Deezer gives it', () => {
    render(<SongSourceTracks tracks={[WATI_BY_NIGHT, THUNDERSTRUCK]} durationSeconds={null} />);
    const [first, second] = listRowTexts();
    expect(first).toMatch(/Wati by NightSexion D'Assaut$/);
    expect(second).toMatch(/ThunderstruckAC\/DC4:52$/);
  });

  it('keeps the cover and the duration beside the start of a long name, cut to two lines that keep it whole in a title', () => {
    const title = 'Infinity Repeating (2013 Demo) [feat. Julian Casablancas+The Voidz]';
    render(<SongSourceTracks tracks={[{ ...THUNDERSTRUCK, title }]} durationSeconds={null} />);
    const name = screen.getByText(title);
    expect(name.classList.contains('text-body')).toBe(true);
    expect(name.title).toBe(title);
    expect(name.className).toContain('line-clamp-2');
    expect(screen.getByText('4:52').classList.contains('self-start')).toBe(true);
  });

  it('draws the focus ring inside the row, where the list cannot cut it', () => {
    render(<SongSourceTracks tracks={[THUNDERSTRUCK]} durationSeconds={292} />);
    const row = screen.getByRole('button', { name: /Thunderstruck/ });
    expect(row.classList.contains('focus-visible:-outline-offset-3')).toBe(true);
  });

  it('says the duration of the song beside the heading', () => {
    render(<SongSourceTracks tracks={[WATI_BY_NIGHT, THUNDERSTRUCK]} durationSeconds={330} />);
    const heading = screen.getByRole('heading', { name: 'Source tracks' });
    expect(heading.parentElement?.textContent).toBe('Source tracks5:30');
  });

  it('says the duration of an inspired song once', () => {
    render(<SongSourceTracks tracks={[THUNDERSTRUCK]} durationSeconds={292} />);
    expect(screen.getAllByText('4:52')).toHaveLength(1);
  });

  it('opens the listen links of the tapped track, and closes them', () => {
    render(<SongSourceTracks tracks={[WATI_BY_NIGHT, THUNDERSTRUCK]} durationSeconds={null} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Thunderstruck/ }));
    const sheet = screen.getByRole('dialog', { name: 'Listen' });
    expect(
      within(sheet)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      'https://www.deezer.com/track/92720046',
      'https://open.spotify.com/track/57bgtoPSgt236HzfBOd8kj',
    ]);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
