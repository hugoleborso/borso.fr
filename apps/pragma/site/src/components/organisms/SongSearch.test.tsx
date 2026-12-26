// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SongSearch } from './SongSearch';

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
});
