import type { QueryClient } from '@tanstack/react-query';
import { bandListKey, type KeptList, type KeptSession } from './band-lists.core';

const SESSIONS_KEY = bandListKey('sessions');

export function readKeptSessions(queryClient: QueryClient): readonly KeptSession[] | undefined {
  return queryClient.getQueryData<KeptList<KeptSession>>(SESSIONS_KEY)?.rows;
}

// @FollowsBlueprint utils-pure-module
export async function whenSessionsAreRead(
  queryClient: QueryClient,
  signal: AbortSignal,
): Promise<readonly KeptSession[]> {
  const known = readKeptSessions(queryClient);
  if (known !== undefined) return known;
  return await new Promise((resolve, reject) => {
    const stopListening = queryClient.getQueryCache().subscribe(() => {
      const sessions = readKeptSessions(queryClient);
      if (sessions !== undefined) {
        stopListening();
        resolve(sessions);
        return;
      }
      const failure = queryClient.getQueryState(SESSIONS_KEY)?.error ?? null;
      if (failure === null) return;
      stopListening();
      reject(failure);
    });
    signal.addEventListener('abort', () => {
      stopListening();
      reject(new DOMException('the band stopped', 'AbortError'));
    });
  });
}
