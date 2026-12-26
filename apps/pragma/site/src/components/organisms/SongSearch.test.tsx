// @vitest-environment jsdom
import { SEARCH_QUERY_MAX_LENGTH } from '@domain/input-limits.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SongSearch, type SongSearchProps } from './SongSearch';

const HIT = {
  deezerTrackId: '92720046',
  title: 'Thunderstruck',
  artist: 'AC/DC',
  album: 'The Razors Edge',
  deezerAlbumId: null,
  durationSeconds: 292,
  durationLabel: '4:52',
  titleVersion: null,
  isrcs: [],
};
const LIVE_HIT = {
  ...HIT,
  deezerTrackId: '1',
  album: null,
  durationLabel: null,
  titleVersion: '(Live)',
};

const PAST_THE_TYPING_PAUSE = { timeout: 4_000 };

// @FollowsBlueprint test-component-render
describe('SongSearch', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('stops Enter, which would send the form of the song around it, and no other key', () => {
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <SongSearch onPick={() => undefined} />
      </QueryClientProvider>,
    );
    const search = screen.getByRole('searchbox');
    expect(fireEvent.keyDown(search, { key: 'Enter' })).toBe(false);
    expect(fireEvent.keyDown(search, { key: 'e' })).toBe(true);
  });

  it('says in a sentence that the search failed', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 404)));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <SongSearch onPick={() => undefined} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'So What' } });
    const alert = await screen.findByRole('alert', undefined, PAST_THE_TYPING_PAUSE);
    expect(alert.textContent).toBe('The search could not be reached. Try again in a moment.');
  });

  async function searchThunderstruck(props: Partial<SongSearchProps>): Promise<HTMLElement[]> {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [HIT, LIVE_HIT] })));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <SongSearch onPick={() => undefined} {...props} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'thunderstruck' } });
    return screen.findAllByRole('button', { name: /Thunderstruck/ }, PAST_THE_TYPING_PAUSE);
  }

  it('says which track is already added, and offers the others', async () => {
    const onPick = vi.fn();
    const [added, live] = await searchThunderstruck({
      onPick,
      addedDeezerTrackIds: [HIT.deezerTrackId],
    });
    expect(added).toHaveProperty('disabled', true);
    expect(added?.textContent).toContain('AC/DC — Thunderstruck (The Razors Edge · 4:52)Added');
    expect(live?.textContent).toMatch(/AC\/DC — Thunderstruck\(Live\)$/);

    if (live !== undefined) fireEvent.click(live);
    expect(onPick).toHaveBeenCalledExactlyOnceWith(LIVE_HIT);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'thunderstruck');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('closes its dropdown on a pick', async () => {
    const [hit] = await searchThunderstruck({ layout: 'dropdown' });
    if (hit !== undefined) fireEvent.click(hit);
    expect(screen.queryByRole('listitem')).toBeNull();
    expect(screen.getByRole('searchbox')).toHaveProperty('value', '');
  });

  it('says that nothing was found', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [] })));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <SongSearch onPick={() => undefined} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
    expect(await screen.findByText('No results.', undefined, PAST_THE_TYPING_PAUSE)).toBeDefined();
  });

  it('takes no more letters than the search accepts', () => {
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <SongSearch onPick={() => undefined} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole('searchbox')).toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH);
  });
});
