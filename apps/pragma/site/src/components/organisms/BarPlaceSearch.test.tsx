// @vitest-environment jsdom
import { SEARCH_QUERY_MAX_LENGTH } from '@domain/input-limits.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BarPlaceSearch } from './BarPlaceSearch';

function renderSearch(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <BarPlaceSearch onPick={vi.fn()} />
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the search of a bar on the map', () => {
  afterEach(cleanup);

  it('asks once, for the whole text, when the typing stops', async () => {
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ places: [] })));
    renderSearch();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Le Tru' } });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Le Truskel' } });
    await waitFor(
      () => expect(stub.calls.map(({ url }) => new URL(url).search)).toEqual(['?query=Le+Truskel']),
      { timeout: 3_000 },
    );
    stub.restore();
  });

  it('takes no more letters than the search accepts', () => {
    renderSearch();
    expect(screen.getByRole('searchbox')).toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH);
  });
});
