/** @Feature alerts */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { api, refuseUnlessAccepted } from '../api.client';
import {
  type DeviceSubscription,
  findDeviceSubscription,
  subscribeDevice,
  unsubscribeDevice,
} from '../push-subscription.adapter';

const publicKeyRoute = api.api.notifications['public-key'].$get;
const subscriptionRoute = api.api.notifications.subscription;

export const pushKeys = {
  all: ['push'] as const,
};

async function fetchPublicKey(): Promise<string> {
  const response = await publicKeyRoute();
  await refuseUnlessAccepted(response);
  return (await response.json()).publicKey;
}

async function saveDevice(device: DeviceSubscription): Promise<void> {
  await refuseUnlessAccepted(await subscriptionRoute.$put({ json: device }));
}

export async function forgetDevice(): Promise<void> {
  const device = await findDeviceSubscription();
  if (device === null) return;
  await refuseUnlessAccepted(
    await subscriptionRoute.$delete({ json: { endpoint: device.endpoint } }),
  );
  await unsubscribeDevice();
}

async function didTurnAlertsOn(): Promise<boolean> {
  const device = await subscribeDevice(fetchPublicKey);
  if (device === null) return false;
  await saveDevice(device);
  return true;
}

// @FollowsBlueprint query-module
export function useAreAlertsOn() {
  return useQuery({
    queryKey: pushKeys.all,
    queryFn: async () => {
      const device = await findDeviceSubscription();
      if (device === null) return false;
      await saveDevice(device);
      return true;
    },
    staleTime: Infinity,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSwitchAlerts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (isWanted: boolean) => {
      if (isWanted) return await didTurnAlertsOn();
      await forgetDevice();
      return false;
    },
    onSuccess: (isOn) => {
      queryClient.setQueryData(pushKeys.all, isOn);
    },
  });
}
