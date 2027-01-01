import type { AppType, TestSeedRouterType } from '@api/app';
import { createApiClient } from '@borso/shared/http/api-client';
import { offerReload } from '@borso/shared/http/reload-offer';
import i18next from 'i18next';
import { composeApiOrigin, composeApiUrl, selectApiBase } from './api-base.utils';
import { readApiBaseSetting } from './environment';

export { readApiError } from './api-error';

const API_BASE = selectApiBase(readApiBaseSetting());

export function apiUrl(pathname: string): string {
  return composeApiUrl(API_BASE, pathname);
}

const tellNewVersion = offerReload(() => i18next.t('common.action.new-version'));

// @FollowsBlueprint typed-api-client
export const api = createApiClient<AppType>(composeApiOrigin(API_BASE), {
  tellNewVersion,
  init: { credentials: 'include' },
});

export const testSeedApi = createApiClient<TestSeedRouterType>(
  composeApiUrl(API_BASE, '/api/__test'),
  {
    tellNewVersion,
    init: { credentials: 'include' },
  },
);

export function isResponseSuccessful(response: { readonly ok: boolean }): boolean {
  return response.ok;
}
