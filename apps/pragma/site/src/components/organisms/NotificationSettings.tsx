/** @Feature notifications */

import type { ParseKeys } from 'i18next';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { hasChangeFailed } from '../../lib/change-set-aside.utils';
import { selectUnkeptFailureKey } from '../../lib/needs-network.utils';
import { readInstallContext } from '../../lib/display-mode.adapter';
import {
  isPushSupported,
  NotificationPermissionRefusedError,
  readNotificationPermission,
} from '../../lib/push-subscription.adapter';
import {
  type NotificationCategory,
  useEnablePush,
  useNotificationPreferences,
  usePushSubscription,
  useUpdateNotificationPreference,
} from '../../lib/queries/notifications.queries';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { HintText } from '../atoms/HintText';
import {
  type EnableFailure,
  isEnableOffered,
  type NotificationOffer,
  selectEnableFailure,
  selectNotificationOffer,
} from './notifications-offer.core';

const OFFER_MESSAGE_KEY: Readonly<Record<NotificationOffer, ParseKeys | null>> = {
  install: 'notifications.installHint',
  unsupported: 'notifications.unsupported',
  denied: 'notifications.denied',
  offer: null,
  enabled: 'notifications.enabled',
};

const ENABLE_FAILURE_KEY: Readonly<Record<EnableFailure, ParseKeys>> = {
  refused: 'notifications.denied',
  failed: 'notifications.enableFailed',
};

const CATEGORY_LABEL_KEY: Readonly<Record<NotificationCategory, ParseKeys>> = {
  takes: 'notifications.categories.takes',
  take_comments: 'notifications.categories.takeComments',
  songs: 'notifications.categories.songs',
  sessions: 'notifications.categories.sessions',
  setlists: 'notifications.categories.setlists',
  streak: 'notifications.categories.streak',
};

function readEnableFailure(failure: Error): EnableFailure {
  return selectEnableFailure({
    isPermissionRefusal: failure instanceof NotificationPermissionRefusedError,
  });
}

function EnableOnThisDevice(): JSX.Element {
  const { t } = useTranslation();
  const enablePush = useEnablePush();
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Button
        variant="secondary"
        disabled={enablePush.isPending}
        onClick={() => enablePush.mutate()}
        className="w-full sm:w-auto"
        icon="bolt"
      >
        {t('notifications.enable')}
      </Button>
      {enablePush.error === null ? null : (
        <HintText tone="danger" role="alert">
          {t(
            selectUnkeptFailureKey(
              enablePush.error,
              ENABLE_FAILURE_KEY[readEnableFailure(enablePush.error)],
            ),
          )}
        </HintText>
      )}
    </div>
  );
}

function CategoryToggles(): JSX.Element {
  const { t } = useTranslation();
  const preferences = useNotificationPreferences();
  const updatePreference = useUpdateNotificationPreference();
  const hasUpdateFailed = hasChangeFailed([updatePreference]);
  return (
    <fieldset className="m-0 mt-4 p-0 border-0 flex flex-col gap-1">
      <legend className="text-label tracking-wider uppercase text-ink-soft mb-2">
        {t('notifications.categoriesTitle')}
      </legend>
      {(preferences.data?.preferences ?? []).map((toggle) => (
        <label
          key={toggle.category}
          className="flex items-center justify-between gap-3 min-h-11 text-meta text-ink"
        >
          {t(CATEGORY_LABEL_KEY[toggle.category])}
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={toggle.enabled}
            onChange={(event) =>
              updatePreference.mutate({ category: toggle.category, enabled: event.target.checked })
            }
          />
        </label>
      ))}
      {hasUpdateFailed ? (
        <HintText tone="danger" role="alert">
          {t('notifications.saveFailed')}
        </HintText>
      ) : null}
    </fieldset>
  );
}

// @FollowsBlueprint organism-query-owning
export function NotificationSettings(): JSX.Element {
  const { t } = useTranslation();
  const isSupported = isPushSupported();
  const subscription = usePushSubscription(isSupported);
  const installContext = readInstallContext();
  const offer = selectNotificationOffer({
    isPushSupported: isSupported,
    permission: readNotificationPermission(),
    isSubscribed: subscription.data !== null && subscription.data !== undefined,
    isIos: installContext.isIos,
    isStandalone: installContext.isStandalone,
  });
  const isEnableShown = isEnableOffered(offer);
  const offerMessageKey = OFFER_MESSAGE_KEY[offer];
  return (
    <Card className="p-4 sm:p-6">
      {offerMessageKey === null ? null : (
        <p className="text-meta text-ink-soft mt-0 mb-3" role="status">
          {t(offerMessageKey)}
        </p>
      )}
      {isEnableShown ? <EnableOnThisDevice /> : null}
      <CategoryToggles />
    </Card>
  );
}
