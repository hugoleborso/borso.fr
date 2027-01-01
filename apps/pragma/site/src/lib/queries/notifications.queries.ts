/** @Feature notifications */

import { NOTIFICATION_CATEGORIES } from '@domain/notification-category.core';
import { useLiveQuery } from '@tanstack/react-db';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { useMemo } from 'react';
import { ApiError, api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBandRow, readBand } from '../band/band.setup';
import {
  readExistingPushSubscription,
  type SavedPushSubscription,
  subscribeToPush,
} from '../push-subscription.adapter';
import { writeKeepingStaleness } from './cache-write.queries';

export const notificationKeys = {
  all: ['notifications'] as const,
  subscription: () => [...notificationKeys.all, 'subscription'] as const,
};

type NotificationPreference = BandRow<'notificationPreferences'>;

function compareCategories(left: NotificationPreference, right: NotificationPreference): number {
  return (
    NOTIFICATION_CATEGORIES.indexOf(left.category) - NOTIFICATION_CATEGORIES.indexOf(right.category)
  );
}

// @FollowsBlueprint query-module
export function usePushSubscription(isSupported: boolean) {
  return useQuery({
    queryKey: notificationKeys.subscription(),
    queryFn: () => readExistingPushSubscription(),
    enabled: isSupported,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

// @FollowsBlueprint query-band-read
export function useNotificationPreferences() {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query.from({ preference: collections.notificationPreferences }),
  );
  return useBandRead(
    ['notificationPreferences'],
    useMemo(() => ({ preferences: [...rows].sort(compareCategories) }), [rows]),
  );
}

async function enablePushOnThisDevice(): Promise<SavedPushSubscription> {
  const keyResponse = await api.api.notifications['vapid-public-key'].$get();
  if (!keyResponse.ok) {
    throw new ApiError(keyResponse.status, `vapid key ${keyResponse.status}`, null);
  }
  const { key } = await keyResponse.json();
  const subscription = await subscribeToPush(key);
  const response = await api.api.notifications.subscriptions.$post({ json: subscription });
  if (!response.ok) {
    throw new ApiError(response.status, `subscription ${response.status}`, null);
  }
  return subscription;
}

/**
 * @Blueprint query-pessimistic-mutation
 * @BlueprintName Pessimistic Mutation
 * @BlueprintUsage Use for a write whose result the client cannot predict, such as an insert the caller reads an identifier back from.
 * @BlueprintDescription Holds no `onMutate` and no rollback, and `onSuccess` writes what the response holds, then invalidates the affected key, so the screen is right even when the read that follows fails. This one has nothing to invalidate, because its key holds the subscription and nothing else. The header states why the optimistic path is refused here, which is the part a reader needs, because the absence of a snapshot otherwise looks like an omission rather than a decision.
 */
export function useEnablePush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: enablePushOnThisDevice,
    onSuccess: (subscription) => {
      writeKeepingStaleness(queryClient, notificationKeys.subscription(), subscription);
    },
  });
}

// @FollowsBlueprint query-band-change
export function useSetNotificationPreference() {
  const { notificationPreferences } = readBand().collections;
  return useBandChange(({ category, enabled }: NotificationPreference) =>
    changeBandRow('setNotificationPreference', 'notificationPreferences', category, {
      patch: { enabled },
      seen: 'as-shown',
      draw: () => {
        notificationPreferences.update(category, (preference) => {
          Object.assign(preference, { enabled });
        });
      },
    }),
  );
}
