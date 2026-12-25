// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SongChartPreviews } from './SongChartPreviews';

const PHOTO_CHART = {
  kind: 'image' as const,
  s3Key: 'chart/song-1/grid.png',
  instrumentIds: [],
  label: null,
};

// @FollowsBlueprint test-component-render
describe('SongChartPreviews', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('says in a sentence that the chart could not be loaded', async () => {
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <FailureNotice />
        <SongChartPreviews
          charts={[PHOTO_CHART]}
          instruments={[]}
          heldInstrumentIds={null}
          surface="song"
          previewClassName=""
        />
      </QueryClientProvider>,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });
});
