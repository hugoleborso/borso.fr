import { writeKeepingStaleness } from '@borso/shared/query-cache/optimistic-write';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PushBellAction, PushLocale } from '../../components/organisms/push-permission.core';
import { ApiError, api } from '../api';
import { readOrCreateDeviceId, readStoredDeviceId } from '../device-id.utils';
import { subscribeBrowserToPush } from '../push-subscription.adapter';

// @FollowsBlueprint query-module
export const pushKeys = {
  all: ['push'] as const,
  subscription: (deviceId: string) => [...pushKeys.all, 'subscription', deviceId] as const,
};

export interface PushBellVariables {
  readonly action: PushBellAction;
  readonly locale: PushLocale;
}

export function readDeviceId(): string {
  return readOrCreateDeviceId(deviceStorage, () => crypto.randomUUID());
}

export function readKnownDeviceId(): string | null {
  return readStoredDeviceId(deviceStorage);
}

async function fetchPublicKey(): Promise<string> {
  const response = await api.api.push['public-key'].$get();
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return (await response.json()).publicKey;
}

export function useDeviceSubscription(deviceId: string | null) {
  return useQuery({
    queryKey: pushKeys.subscription(deviceId ?? ''),
    queryFn: async () => {
      const response = await api.api.push.subscriptions[':deviceId'].$get({
        param: { deviceId: deviceId ?? '' },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    enabled: deviceId !== null,
  });
}

async function removeDevice(deviceId: string) {
  const response = await api.api.push.subscriptions[':deviceId'].$delete({ param: { deviceId } });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

async function saveDevice(
  deviceId: string,
  locale: PushLocale,
  wantsShotgunOpening: boolean | null,
) {
  const subscription = await subscribeBrowserToPush(fetchPublicKey);
  const response = await api.api.push.subscriptions[':deviceId'].$put({
    param: { deviceId },
    json: {
      ...subscription,
      locale,
      ...(wantsShotgunOpening === null ? {} : { wantsShotgunOpening }),
    },
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

async function applyBellAction(deviceId: string, variables: PushBellVariables) {
  const { action } = variables;
  if (action.kind === 'remove') return removeDevice(deviceId);
  return saveDevice(deviceId, variables.locale, action.wantsShotgunOpening);
}

// @FollowsBlueprint query-pessimistic-mutation
export function useApplyPushBell() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: PushBellVariables) => {
      const deviceId = readDeviceId();
      return { deviceId, answer: await applyBellAction(deviceId, variables) };
    },
    onSuccess: ({ deviceId, answer }) => {
      writeKeepingStaleness(queryClient, pushKeys.subscription(deviceId), answer);
    },
  });
}
