import type { BandCollectionName } from '@domain/read-group.core';
import type { QueryClient } from '@tanstack/react-query';
import { act } from 'react';
import { bandListKey } from './band-lists.core';
import { onBandStatusChange, readBandStatus } from './band.setup';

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
