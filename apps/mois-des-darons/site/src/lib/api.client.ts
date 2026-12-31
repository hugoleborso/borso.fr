/** @DependsOnExternal mois-des-darons-api */

import type { AppRouter } from '@api/app';
import type { CompetitionRefusalCode } from '@domain/competition-refusal-codes.types';
import { createApiClient } from '@borso/shared/http/api-client';
import { offerReload } from '@borso/shared/http/reload-offer';
import i18next from 'i18next';
import {
  composeAssistantAddress,
  composePortraitAddress,
  composeProofAddress,
  type PortraitOwner,
  selectApiBase,
} from './api-address.core';
import { ApiError, readFailureCode } from '@borso/shared/http/api-failure';

const API_BASE = selectApiBase(import.meta.env.VITE_API_BASE);

interface Answer {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

// @FollowsBlueprint typed-api-client
export const api = createApiClient<AppRouter>(API_BASE, {
  init: { credentials: 'include' },
  tellNewVersion: offerReload(() => i18next.t('common.new-version')),
});

export async function refuseUnlessAccepted(
  response: Answer,
  acceptedRefusal?: CompetitionRefusalCode,
): Promise<void> {
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  const code = readFailureCode(body);
  if (code !== acceptedRefusal) throw new ApiError(response.status, code);
}

export function getPortraitAddress(member: PortraitOwner): string | null {
  return composePortraitAddress(API_BASE, member);
}

export function getAssistantAddress(): string {
  return composeAssistantAddress(API_BASE, window.location.origin);
}

export function getProofAddress(successId: string): string {
  return composeProofAddress(API_BASE, successId);
}
