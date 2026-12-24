// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { describeSetlistsOfSong } from '../../routes/catalog/song-page.core';
import { SongSetlistsLine } from './SongSetlistsLine';

const LONG_NAME = 'The second set of the summer party in the park by the river';

function describeNamed(names: readonly string[]) {
  return describeSetlistsOfSong(
    names.map((name) => ({ id: name, name, songIds: ['song-1'] })),
    'song-1',
    'Untitled setlist',
  );
}

// @FollowsBlueprint test-component-render
describe('SongSetlistsLine', () => {
  afterEach(cleanup);

  it('names the setlists on the page while their names are short', () => {
    render(<SongSetlistsLine line={describeNamed(['Short set', 'Bars'])} />);
    expect(screen.getByText('In Short set, Bars')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('counts a lone setlist in the singular when its name is too long for the page', () => {
    render(<SongSetlistsLine line={describeNamed([`${LONG_NAME}, 2026`])} />);
    fireEvent.click(screen.getByRole('button', { name: 'In 1 setlist' }));
    expect(screen.getByRole('listitem').textContent).toBe(`${LONG_NAME}, 2026`);
  });

  it('counts setlists with long names, and names them all in a sheet on a tap', () => {
    render(<SongSetlistsLine line={describeNamed([LONG_NAME, 'Bars of the old town'])} />);
    fireEvent.click(screen.getByRole('button', { name: 'In 2 setlists' }));
    const sheet = screen.getByRole('dialog', { name: 'Setlists' });
    expect(
      within(sheet)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([LONG_NAME, 'Bars of the old town']);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
