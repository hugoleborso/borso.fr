import type { AppRouter } from '@api/app';
import { createApiClient } from '@borso/shared/http/api-client';
import { offerReload } from '@borso/shared/http/reload-offer';
import i18next from 'i18next';

const RAW_API_BASE: unknown = import.meta.env.VITE_API_BASE;
const API_BASE: string =
  typeof RAW_API_BASE === 'string' && RAW_API_BASE.length > 0
    ? RAW_API_BASE.replace(/\/$/, '')
    : '';

// @FollowsBlueprint typed-api-client
export const api = createApiClient<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
  tellNewVersion: offerReload(() => i18next.t('common.newVersion')),
});
