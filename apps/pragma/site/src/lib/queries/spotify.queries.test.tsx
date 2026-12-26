// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { BandProvider } from '../band/band-provider.test-utils';
import { stubBand, whenBandIsRead } from '../band/band-start.test-utils';
import { createIsolatedQueryClient, type FetchStub } from './queries.test-utils';
import { useSpotifyConnection } from './spotify.queries';

function Status(): JSX.Element {
  return <p>{useSpotifyConnection().data?.status}</p>;
}

// @FollowsBlueprint test-query-hook
describe('useSpotifyConnection', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('asks again at every visit, so the account another member connected shows', async () => {
    const answers = { '/api/spotify/connection': { status: 'none' } };
    const network = stubBand(answers);
    stub = network;
    const client = createIsolatedQueryClient();
    const app = (isOpen: boolean): JSX.Element => (
      <BandProvider client={client}>{isOpen ? <Status /> : null}</BandProvider>
    );
    const { rerender } = render(app(false));
    await whenBandIsRead(client);
    const readsAtOpening = network.calls.length;

    answers['/api/spotify/connection'] = { status: 'connected' };
    rerender(app(true));
    expect(screen.getByText('none')).toBeTruthy();
    expect(await screen.findByText('connected')).toBeTruthy();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    const asked = network.calls.slice(readsAtOpening).map(({ url }) => new URL(url).pathname);
    expect(asked).toEqual(['/api/spotify/connection']);
  });
});
