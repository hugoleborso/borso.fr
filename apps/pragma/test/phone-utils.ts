import { QueryClient } from '@tanstack/react-query';
import { act } from '@testing-library/react';
import { createElement, type JSX, type ReactNode } from 'react';
import { onTestFinished, vi } from 'vitest';
import { BandProvider } from '@site/lib/band/band-provider.test-utils';
import { readBand } from '@site/lib/band/band.setup';
import { deferred } from '@site/lib/queries/queries.test-utils';
import { rememberSessionMarker } from '@site/lib/session-marker.adapter';
import {
  type AuthenticatedApp,
  DEFAULT_CLIENT_ADDRESS,
  lambdaEnvironmentFrom,
  TEST_HOST,
} from './auth-utils';

export interface AnsweredWrite {
  readonly route: string;
  readonly body: string;
  readonly status: number;
}

const NOT_HELD: Promise<undefined> = Promise.resolve(undefined);
const READ_BATCH = 'POST /api/read-batch';

export async function openPhone({ app, cookieHeader, memberId }: AuthenticatedApp) {
  const environment = lambdaEnvironmentFrom(DEFAULT_CLIENT_ADDRESS);
  const network = { isCut: false, hold: NOT_HELD };
  const received: string[] = [];
  const answered: AnsweredWrite[] = [];
  const pending = new Set<Promise<Response>>();
  const ask = async (request: Request): Promise<Response> => {
    const asked = Promise.resolve(app.request(request, undefined, environment));
    pending.add(asked);
    return await asked.finally(() => pending.delete(asked));
  };
  const whenAllAnswered = async (): Promise<void> => {
    while (pending.size > 0) await Promise.allSettled(pending);
  };
  onTestFinished(whenAllAnswered);
  globalThis.fetch = async (input, init) => {
    if (network.isCut) throw new TypeError('Failed to fetch');
    const request =
      input instanceof Request ? input : new Request(new URL(String(input), TEST_HOST), init);
    request.headers.set('cookie', cookieHeader);
    const route = `${request.method} ${new URL(request.url).pathname}`;
    const isRead = request.method === 'GET' || route === READ_BATCH;
    if (isRead) return await ask(request);
    const body = await request.clone().text();
    received.push(route);
    await network.hold;
    const response = await ask(request);
    answered.push({ route, body, status: response.status });
    return response;
  };
  rememberSessionMarker();
  const client = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } });
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element =>
    createElement(BandProvider, { client, memberId, isSendingChanges: true }, children);
  return {
    network,
    wrapper,
    received,
    answered,
    whenAllAnswered,
    holdWrites: () => {
      const held = deferred<undefined>();
      network.hold = held.promise;
      return (): void => held.resolve(undefined);
    },
    leaveNetwork: () => {
      network.isCut = true;
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    },
    findNetworkAgain: () => {
      network.isCut = false;
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      act(() => void window.dispatchEvent(new Event('online')));
    },
    refresh: async () => await act(async () => await client.invalidateQueries()),
    refusals: () => readBand().refusals.listOf(memberId),
  };
}
