// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import { forgetSeat, loadSeatToken } from '@site/lib/device-profile.store';
import { FIXTURE_CODE, makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamePage } from './GamePage';

const translate = i18next.getFixedT(null, 'lobby');

function readAddress(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : input.toString();
}

function answerJson(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function serveLobby(seatToken: string | null) {
  const { code, table, rematchCode, groupId } = makeFixtureCache();
  const viewer = seatToken === null ? { kind: 'spectator' } : { kind: 'seat', seat: 1 };
  const lobby = {
    code,
    table,
    rematchCode,
    groupId,
    status: 'lobby',
    hostSeat: 0,
    log: [],
    view: { ...makeFixtureView({ phase: 'lobby', setup: null }), viewer },
  };
  return vi.fn(async (input: RequestInfo | URL) => {
    const isConfig = readAddress(input).endsWith('/api/config');
    return await Promise.resolve(
      answerJson(isConfig ? { websocketUrl: null } : { ...lobby, seatToken }),
    );
  });
}

function open(): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GamePage code={FIXTURE_CODE} />
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('GamePage on a device that holds no seat token', () => {
  beforeEach(() => {
    forgetSeat(FIXTURE_CODE);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    forgetSeat(FIXTURE_CODE);
  });

  it('opens the seat the player already holds, with no offer of a second one', async () => {
    const fetchStub = serveLobby('second-phone-token');
    vi.stubGlobal('fetch', fetchStub);
    open();
    await waitFor(() => expect(loadSeatToken(FIXTURE_CODE)).toBe('second-phone-token'));
    expect(fetchStub).toHaveBeenCalledWith(
      `/api/games/${FIXTURE_CODE}/seats/me`,
      expect.objectContaining({ method: 'POST' }),
    );
    expect(screen.queryByText(translate('join.submit'))).toBeNull();
    expect(document.body.textContent).toContain('Hugo');
  });

  it('offers a seat to a player who holds none', async () => {
    vi.stubGlobal('fetch', serveLobby(null));
    open();
    await waitFor(() =>
      expect(document.body.textContent).toMatch(
        new RegExp(`${translate('join.submit')}|${translate('join.watch')}`, 'u'),
      ),
    );
    expect(loadSeatToken(FIXTURE_CODE)).toBeNull();
  });
});
