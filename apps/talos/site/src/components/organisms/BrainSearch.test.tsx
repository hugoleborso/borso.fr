// @vitest-environment jsdom
import { SEARCH_QUERY_MAX_LENGTH } from '@domain/search.core';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { createIsolatedQueryClient } from '../../lib/queries/queries.test-utils';
import { BrainSearch } from './BrainSearch';

// @FollowsBlueprint test-component-render
describe('the search of the memory', () => {
  afterEach(cleanup);

  it('takes no more letters than the search accepts', () => {
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <MemoryRouter>
          <BrainSearch />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('searchbox')).toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH);
  });
});
