/** @DependsOnExternal archipel-api */

import type { AppRouter } from '@api/app';
import { createApiClient } from '@borso/shared/http/api-client';
import { offerReload } from '@borso/shared/http/reload-offer';
import i18next from 'i18next';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { ApiError, readFailureCode } from '@borso/shared/http/api-failure';

const RAW_API_BASE: unknown = import.meta.env.VITE_API_BASE;
const API_BASE: string =
  typeof RAW_API_BASE === 'string' && RAW_API_BASE.length > 0
    ? RAW_API_BASE.replace(/\/$/u, '')
    : '';

const REFUSED_STATUS = 409;

interface Answer {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

// @FollowsBlueprint typed-api-client
export const api = createApiClient<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
  tellNewVersion: offerReload(() => i18next.t('newVersion')),
});

const gameRoute = api.api.games[':code'];

export type GameAnswer = InferResponseType<typeof gameRoute.$get>;
export type SeatedAnswer = InferResponseType<typeof api.api.games.$post>;
export type PlayAnswer = InferResponseType<typeof gameRoute.actions.$post>;
export type CreateGameBody = InferRequestType<typeof api.api.games.$post>['json'];
export type LobbyChange = InferRequestType<typeof gameRoute.lobby.$patch>['json'];
export type LobbySettings = NonNullable<LobbyChange['settings']>;
export type BotSeatChoice = NonNullable<LobbyChange['bots']>[number];

export async function refuseUnlessAccepted(response: Answer): Promise<void> {
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, readFailureCode(body));
}

export async function refuseUnlessAnswered(response: Answer): Promise<void> {
  if (response.status === REFUSED_STATUS) return;
  await refuseUnlessAccepted(response);
}
