// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { todayKeys } from '../../lib/queries/today.queries';
import { ScanSettings } from './ScanSettings';

const LAST_RUNS = { scan: null, macCollection: null };

function renderSettings(answers: Response[]) {
  const stub = stubFetch(async (request) => {
    if (new URL(request.url).pathname !== '/api/today') return jsonResponse(null, 404);
    return await Promise.resolve(answers.shift() ?? jsonResponse(null, 500));
  });
  const client = createIsolatedQueryClient();
  render(
    <QueryClientProvider client={client}>
      <ScanSettings />
    </QueryClientProvider>,
  );
  return { stub, client };
}

// @FollowsBlueprint test-component-render
describe('the last scan in the settings', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('stays on the screen when a later read of the day fails', async () => {
    const opened = renderSettings([jsonResponse({ lastRuns: LAST_RUNS })]);
    stub = opened.stub;
    await screen.findByRole('button', { name: 'Dernier scan' });
    await act(async () => await opened.client.refetchQueries({ queryKey: todayKeys.all }));
    await waitFor(() => {
      expect(opened.client.getQueryState(todayKeys.overview())?.status).toBe('error');
    });
    expect(screen.getByRole('button', { name: 'Dernier scan' })).toBeTruthy();
  });

  it('offers to read the day again when it never was', async () => {
    stub = renderSettings([]).stub;
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
  });
});
