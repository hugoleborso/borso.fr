// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { SongDetailHeader, type SongDetailHeaderProps } from './SongDetailHeader';

const PREVIEW_URL = 'https://cdnt-preview.dzcdn.net/api/1/1/c/8/a/0/c8a6.mp3?hdnea=exp=1';

const SOURCE_TRACK = {
  deezerTrackId: '92720046',
  deezerAlbumId: null,
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: [],
  spotifyTrackId: null,
  spotifyCheckedAt: null,
};
const LONG_ARTIST = 'Journey avec une fin ouverte puis une reprise avec une fin.';

function renderHeader(
  overrides: Partial<Pick<SongDetailHeaderProps, 'previewUrl'>> = {},
  artist = 'Daft Punk',
  sourceTracks: SongDetailHeaderProps['song']['sourceTracks'] = [],
): void {
  render(
    <MemoryRouter>
      <SongDetailHeader
        song={{
          id: 'song-1',
          title: 'Get Lucky',
          sourceTracks,
          artist,
          status: 'wip',
          deezerAlbumId: null,
        }}
        previewUrl={PREVIEW_URL}
        {...overrides}
      >
        <p>Pinned tabs</p>
      </SongDetailHeader>
    </MemoryRouter>,
  );
}

function isBesideCover(): boolean {
  return screen.getByRole('link', { name: 'Songs' }).className.includes('flex-[0_0_2.75rem]');
}

// @FollowsBlueprint test-component-render
describe('SongDetailHeader', () => {
  afterEach(() => {
    cleanup();
  });

  it('names the song, its artist and its status', () => {
    renderHeader();
    expect(screen.getByRole('heading', { level: 1, name: 'Get Lucky' })).toBeTruthy();
    expect(screen.getByText('Daft Punk')).toBeTruthy();
    expect(screen.getByText('In progress')).toBeTruthy();
  });

  it('writes an artist past 40 characters whole and smaller, so the record button covers nothing', () => {
    renderHeader({}, LONG_ARTIST);
    const artist = screen.getByText(LONG_ARTIST);
    expect(artist.classList.contains('text-meta')).toBe(true);
    expect(artist.className).not.toMatch(/(^| )(truncate|line-clamp)/);
    cleanup();
    renderHeader();
    expect(screen.getByText('Daft Punk').classList.contains('text-body')).toBe(true);
  });

  it('cuts only an artist past 48 characters, never the status beside it', () => {
    renderHeader({}, LONG_ARTIST);
    const artist = screen.getByTitle(LONG_ARTIST);
    expect(artist.classList.contains('max-sm:compact-screen:line-clamp-1')).toBe(true);
    const status = screen.getByText('In progress');
    expect(status.closest('[class*="line-clamp"]')).toBeNull();
    expect(status.parentElement?.classList.contains('low-phone:shrink-0')).toBe(true);
  });

  it('puts the back arrow beside the cover of a song with source tracks, and of no other', () => {
    renderHeader();
    expect(isBesideCover()).toBe(false);
    cleanup();
    renderHeader({}, 'Daft Punk', [SOURCE_TRACK]);
    expect(isBesideCover()).toBe(true);
  });

  it('pins what it is given under the title', () => {
    renderHeader();
    expect(within(screen.getByRole('banner')).getByText('Pinned tabs')).toBeTruthy();
  });

  it('offers the excerpt over the cover when the song has one', () => {
    renderHeader();
    expect(screen.getByRole('button', { name: 'Play a 30-second excerpt' })).toBeTruthy();
    expect(document.querySelector('audio')?.getAttribute('src')).toBe(PREVIEW_URL);
  });

  it('draws no play button for a song with no excerpt', () => {
    renderHeader({ previewUrl: null });
    expect(screen.queryByRole('button', { name: 'Play a 30-second excerpt' })).toBeNull();
    expect(document.querySelector('audio')).toBeNull();
  });

  it('shows Edit as an icon on the phone, and keeps its name', () => {
    renderHeader();
    const edit = screen.getByRole('link', { name: 'Edit' });
    expect(within(edit).getByText('Edit').classList.contains('max-sm:sr-only')).toBe(true);
    expect(edit.querySelector('svg')).not.toBeNull();
  });

  it('opens the song edit page in one tap, with no menu to open first', () => {
    renderHeader();
    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      '/catalog/song-1/edit',
    );
    expect(screen.queryByRole('button', { name: 'More actions on this song' })).toBeNull();
  });
});
