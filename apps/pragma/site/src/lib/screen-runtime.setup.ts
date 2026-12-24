import { QueryCache, QueryClient } from '@tanstack/react-query';
import { keepFocusedFieldAboveKeyboard } from './keyboard-reveal.adapter';
import { watchScreenPlacement } from './screen-placement.adapter';
import { pinBottomBarsToVisualViewport } from './visual-viewport.adapter';

const DEFAULT_STALE_TIME_MS = 300_000;
export const CACHE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { readonly reportFailure?: (error: Error) => void };
  }
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => query.meta?.reportFailure?.(error),
    }),
    defaultOptions: {
      queries: { staleTime: DEFAULT_STALE_TIME_MS, gcTime: CACHE_LIFETIME_MS, retry: 0 },
      mutations: { retry: 0 },
    },
  });
}

export function startScreenBehaviour(): void {
  pinBottomBarsToVisualViewport();
  keepFocusedFieldAboveKeyboard();
  watchScreenPlacement();
}
