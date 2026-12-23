/** @DependsOnExternal mois-des-darons-api */

import type { AppRouter } from '@api/app';
import { hc } from 'hono/client';
import {
  composeAssistantAddress,
  composePortraitAddress,
  composeProofAddress,
  type PortraitOwner,
  selectApiBase,
} from './api-address.core';
import { ApiError, readFailureCode } from './api-failure.core';

const API_BASE = selectApiBase(import.meta.env.VITE_API_BASE);

interface Answer {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

// @FollowsBlueprint typed-api-client
export const api = hc<AppRouter>(API_BASE, { init: { credentials: 'include' } });

export async function refuseUnlessAccepted(response: Answer): Promise<void> {
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, readFailureCode(body));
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
