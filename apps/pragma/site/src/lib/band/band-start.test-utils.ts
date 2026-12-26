import { isKeptWrite } from '@domain/kept-write.core';
import type { BandCollectionName } from '@domain/read-group.core';
import type { QueryClient } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react';
import { act } from 'react';
import { type FetchStub, jsonResponse, stubFetch } from '../queries/queries.test-utils';
import { bandListKey } from './band-lists.core';
import { onBandStatusChange, readBandStatus } from './band.setup';
import { EMPTY_BAND_ANSWERS } from './fake-band-server.test-utils';

export async function whenBandStarted(): Promise<void> {
  await act(
    () =>
      new Promise<void>((resolve) => {
        if (readBandStatus() === 'started') resolve();
        onBandStatusChange((status) => {
          if (status === 'started') resolve();
        });
      }),
  );
}

export function seedBandList(
  client: QueryClient,
  name: BandCollectionName,
  rows: readonly object[],
): void {
  client.setQueryData(bandListKey(name), { etag: null, rows });
}

export async function whenBandIsRead(client: QueryClient): Promise<void> {
  await whenBandStarted();
  await waitFor(() => {
    if (client.isFetching() > 0) throw new Error('the lists of the band are still being read');
  });
}

export function stubBand(
  lists: Readonly<Record<string, object>>,
  answerWrite: (request: Request) => Promise<Response> = async () => jsonResponse({}),
): FetchStub {
  let isOutdatedByAWrite = false;
  return stubFetch(async (request) => {
    const { pathname } = new URL(request.url);
    if (request.method !== 'GET') {
      const answer = await answerWrite(request);
      isOutdatedByAWrite ||= answer.ok && isKeptWrite(request.method, pathname);
      return answer;
    }
    const isListOfTheBand = pathname in EMPTY_BAND_ANSWERS;
    if (isOutdatedByAWrite && isListOfTheBand) return await new Promise<never>(() => undefined);
    const body = lists[pathname] ?? EMPTY_BAND_ANSWERS[pathname];
    return body === undefined ? jsonResponse({ error: 'not-found' }, 404) : jsonResponse(body);
  });
}

export function listWrites({ calls }: FetchStub): string[] {
  return calls
    .filter((request) => request.method !== 'GET')
    .map((request) => `${request.method} ${new URL(request.url).pathname}`);
}
