// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SongCover, type SongCoverProps } from './SongCover';

function buildTracks(count: number): SongCoverProps['sourceTracks'] {
  return Array.from({ length: count }, (_, index) => ({
    deezerTrackId: `track-${String(index)}`,
    deezerAlbumId: `album-${String(index)}`,
    title: `Wati ${String(index)}`,
  }));
}

function renderCover(
  sourceTracks: SongCoverProps['sourceTracks'],
  size: SongCoverProps['size'] = 'sm',
): HTMLElement {
  const { container } = render(
    <SongCover
      title="Pragma Struck"
      deezerAlbumId="own-album"
      sourceTracks={sourceTracks}
      size={size}
    />,
  );
  return container;
}

function listAlbumIds(container: HTMLElement): (string | undefined)[] {
  return [...container.querySelectorAll('img')].map(
    (image) => /album\/([^/]+)\/image/.exec(image.src)?.[1],
  );
}

function readShape(container: HTMLElement): string | null {
  return container.querySelector('[data-cover-shape]')?.getAttribute('data-cover-shape') ?? null;
}

// @FollowsBlueprint test-component-render
describe('SongCover', () => {
  afterEach(cleanup);

  it('draws the cover of a song without source tracks', () => {
    const container = renderCover([]);
    expect(listAlbumIds(container)).toEqual(['own-album']);
    expect(readShape(container)).toBeNull();
  });

  it('draws the cover of the one source track, and its initials when it has none', () => {
    const container = renderCover(buildTracks(1));
    expect(listAlbumIds(container)).toEqual(['album-0']);
    expect(readShape(container)).toBeNull();
    cleanup();
    const track = { deezerTrackId: '1', deezerAlbumId: null, title: 'Thunder Struck' };
    expect(renderCover([track]).textContent).toBe('TS');
  });

  it.each([
    [2, 'halves', 'grid-rows-1'],
    [3, 'tall-and-quarters', '[&>:first-child]:row-span-2'],
    [4, 'grid', 'grid-rows-2'],
  ])('draws %i source tracks in order as %s', (count, shape, rowsClass) => {
    const container = renderCover(buildTracks(count));
    expect(listAlbumIds(container)).toEqual(
      buildTracks(count).map(({ deezerAlbumId }) => deezerAlbumId),
    );
    expect(readShape(container)).toBe(shape);
    expect(container.firstElementChild?.classList.contains(rowsClass)).toBe(true);
    expect(container.textContent).toBe('');
  });

  it('counts the source tracks behind the first three over the cover of the fourth', () => {
    const container = renderCover(buildTracks(6), 'sheet');
    expect(listAlbumIds(container)).toEqual(['album-0', 'album-1', 'album-2', 'album-3']);
    expect(container.textContent).toBe('+3');
  });

  it('leaves only the tile of a failed cover tinted', () => {
    const container = renderCover(buildTracks(3));
    const [, second] = container.querySelectorAll('img');
    if (second === undefined) throw new Error('the second tile draws no image');
    fireEvent.error(second);
    expect(listAlbumIds(container)).toEqual(['album-0', 'album-2']);
    const tile = container.querySelector<HTMLElement>('[data-cover-shape] > span');
    expect(tile?.style.backgroundColor).not.toBe('');
    expect(container.textContent).toBe('');
  });
});
