// @vitest-environment jsdom
import { SEARCH_QUERY_MAX_LENGTH } from '@domain/input-limits.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { createIsolatedQueryClient } from '../../lib/queries/queries.test-utils';
import { BarPlaceSearch } from './BarPlaceSearch';

// @FollowsBlueprint test-component-render
describe('the search of a bar on the map', () => {
  afterEach(cleanup);

  it('takes no more letters than the search accepts', () => {
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <BarPlaceSearch onPick={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole('searchbox')).toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH);
  });
});
