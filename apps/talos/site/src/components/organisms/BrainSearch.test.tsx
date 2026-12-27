// @vitest-environment jsdom
import { SEARCH_QUERY_MAX_LENGTH } from '@domain/search.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BrainSearch } from './BrainSearch';

function renderSearch(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter>
        <BrainSearch />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the search of the memory', () => {
  afterEach(cleanup);

  it('asks once, for the whole text, when the typing stops', async () => {
    const stub = stubFetch((request) =>
      Promise.resolve(
        request.url.includes('/api/search') ? jsonResponse([]) : jsonResponse(null, 404),
      ),
    );
    const listSearches = () =>
      stub.calls
        .map(({ url }) => new URL(url))
        .filter(({ pathname }) => pathname === '/api/search')
        .map(({ searchParams }) => searchParams.get('q'));
    renderSearch();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sema' } });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'semaine' } });
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'semaine');
    await waitFor(() => expect(listSearches()).toEqual(['semaine']));
    stub.restore();
  });

  it('takes no more letters than the search accepts', () => {
    renderSearch();
    expect(screen.getByRole('searchbox')).toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH);
  });
});
