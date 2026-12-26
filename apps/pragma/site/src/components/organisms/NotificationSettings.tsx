/** @Feature notifications */

import type { NotificationCategory } from '@domain/notification-category.core';
import type { ParseKeys } from 'i18next';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { readInstallContext } from '../../lib/display-mode.adapter';
import {
  isPushSupported,
  NotificationPermissionRefusedError,
  readNotificationPermission,
} from '../../lib/push-subscription.adapter';
import {
  useEnablePush,
  useNotificationPreferences,
  usePushSubscription,
  useSetNotificationPreference,
} from '../../lib/queries/notifications.queries';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { FailureSentence } from '../molecules/FailureSentence';
import {
  isEnableOffered,
  type NotificationOffer,
  selectNotificationOffer,
} from './notifications-offer.core';

const OFFER_MESSAGE_KEY: Readonly<Record<NotificationOffer, ParseKeys | null>> = {
  install: 'notifications.installHint',
  unsupported: 'notifications.unsupported',
  denied: 'notifications.denied',
  offer: null,
  enabled: 'notifications.enabled',
};

const CATEGORY_LABEL_KEY: Readonly<Record<NotificationCategory, ParseKeys>> = {
  takes: 'notifications.categories.takes',
  take_comments: 'notifications.categories.takeComments',
  songs: 'notifications.categories.songs',
  sessions: 'notifications.categories.sessions',
  setlists: 'notifications.categories.setlists',
  streak: 'notifications.categories.streak',
};

function isPermissionRefusal(error: unknown): boolean {
  return error instanceof NotificationPermissionRefusedError;
}

function EnableOnThisDevice(): JSX.Element {
  const { t } = useTranslation();
  const enablePush = useEnablePush();
  const isDenied = isPermissionRefusal(enablePush.error);
  return (
    <div className="flex flex-col gap-2 low-phone-with-strip:flex-row low-phone-with-strip:items-center sm:flex-row sm:items-center">
      <Button
        variant="secondary"
        disabled={enablePush.isPending}
        onClick={() => enablePush.mutate()}
        className="w-full low-phone-with-strip:w-auto low-phone-with-strip:shrink-0 sm:w-auto"
        icon="bolt"
      >
        {t('notifications.enable')}
      </Button>
      {isDenied ? (
        <FailureSentence error={enablePush.error}>{t('notifications.denied')}</FailureSentence>
      ) : null}
    </div>
  );
}

function CategoryToggles(): JSX.Element {
  const { t } = useTranslation();
  const preferences = useNotificationPreferences();
  const setPreference = useSetNotificationPreference();
  return (
    <fieldset className="m-0 mt-2 low-phone:mt-1 low-phone-with-strip:mt-0 p-0 border-0 flex flex-col">
      <legend className="text-label tracking-wider uppercase text-ink-soft">
        {t('notifications.categoriesTitle')}
      </legend>
      {preferences.data?.preferences.map((toggle) => (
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
              setPreference.mutate({ category: toggle.category, enabled: event.target.checked })
            }
          />
        </label>
      ))}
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
    <Card className="px-4 py-2 low-phone:py-1 low-phone-with-strip:py-1 sm:px-6 sm:py-4">
      {offerMessageKey === null ? null : (
        <p className="text-meta text-ink-soft mt-0 mb-2" role="status">
          {t(offerMessageKey)}
        </p>
      )}
      {isEnableShown ? <EnableOnThisDevice /> : null}
      <CategoryToggles />
    </Card>
  );
}
