import type { AppRouter } from '@api/app';
import { hc } from 'hono/client';
import { ApiError, readFailureCode } from './account-refusal.core';

const RAW_API_BASE: unknown = import.meta.env.VITE_API_BASE;
const API_BASE: string =
  typeof RAW_API_BASE === 'string' && RAW_API_BASE.length > 0
    ? RAW_API_BASE.replace(/\/$/, '')
    : '';

interface Answer {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

export async function refuseUnlessAccepted(response: Answer): Promise<void> {
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, readFailureCode(body));
}

// @FollowsBlueprint typed-api-client
export const api = hc<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
});
