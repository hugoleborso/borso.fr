import { API_BASE, fetchWatchingSessionEnd } from '../api.client';
import type { BandChangeRequest } from './change-runner.setup';
import { readEarlierRequest } from './earlier-change.core';

// @FollowsBlueprint machine-singleton
export const HANDED_OVER_REQUEST: BandChangeRequest = {
  written: (input) => readEarlierRequest(input).root,
  send: async ({ input, options }) => {
    const { method, path, headers, body } = readEarlierRequest(input);
    return await fetchWatchingSessionEnd(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers: { ...headers, ...options.headers },
      body,
    });
  },
};
