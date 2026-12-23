import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { describeSetlistsOfSong } from '../../routes/catalog/song-page.core';
import { SongSetlistsLine } from './SongSetlistsLine';

const SETLISTS = ['Main set', 'Short set', 'Bars', 'Wedding'].map((name) => ({
  id: name,
  name,
  songIds: ['song-1'],
}));

// @FollowsBlueprint test-component-render
describe('SongSetlistsLine', () => {
  afterEach(cleanup);

  it('names up to three setlists on the page', () => {
    render(<SongSetlistsLine line={describeSetlistsOfSong(SETLISTS.slice(1), 'song-1')} />);
    expect(screen.getByText('In Short set, Bars, Wedding')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('counts more than three, and names them all in a sheet on a tap', () => {
    render(<SongSetlistsLine line={describeSetlistsOfSong(SETLISTS, 'song-1')} />);
    fireEvent.click(screen.getByRole('button', { name: 'In 4 setlists' }));
    const sheet = screen.getByRole('dialog', { name: 'Setlists' });
    expect(
      within(sheet)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['Main set', 'Short set', 'Bars', 'Wedding']);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
