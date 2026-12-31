import type { AppRouter } from '@api/app';
import { createApiClient } from '@borso/shared/http/api-client';
import { offerReload } from '@borso/shared/http/reload-offer';
import i18next from 'i18next';
import { selectApiBase } from './api-base.core';

const API_BASE = selectApiBase(import.meta.env.VITE_API_BASE);

function fetchFromBrowser(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, init);
}

export function buildApiClient(fetchFunction: typeof fetch = fetchFromBrowser) {
  return createApiClient<AppRouter>(API_BASE, {
    init: { credentials: 'include' },
    fetch: fetchFunction,
    tellNewVersion: offerReload(() => i18next.t('common.action.new-version')),
  });
}

export type ApiClient = ReturnType<typeof buildApiClient>;

// @FollowsBlueprint typed-api-client
export const api: ApiClient = buildApiClient();
