import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readPushCapabilities } from '../../lib/push-subscription.adapter';
import {
  readKnownDeviceId,
  useApplyPushBell,
  useDeviceSubscription,
} from '../../lib/queries/push.queries';
import { Show } from '../atoms/Show';
import { HomeScreenHint } from '../molecules/HomeScreenHint';
import { PushBell } from '../molecules/PushBell';
import {
  describePushBell,
  type PushBellScope,
  selectPushBellLabelKey,
  selectPushBellLook,
  selectPushLocale,
} from './push-permission.core';

const HOME_SCREEN_STEP_KEYS = [
  'push.home-screen.step-1',
  'push.home-screen.step-2',
  'push.home-screen.step-3',
] as const;

interface PushAlertToggleProps {
  readonly scope: PushBellScope;
  readonly isLatestAction?: boolean;
  readonly onAttempt?: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function PushAlertToggle({ scope, isLatestAction = true, onAttempt }: PushAlertToggleProps) {
  const { t, i18n } = useTranslation();
  const [deviceId, setDeviceId] = useState(readKnownDeviceId);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const subscription = useDeviceSubscription(deviceId);
  const applyBell = useApplyPushBell();
  const bell = describePushBell({
    scope,
    capabilities: readPushCapabilities(),
    subscription: subscription.data?.subscription ?? null,
    isPending: applyBell.isPending,
    hasFailed: applyBell.isError,
    isLatestAction,
  });
  const openHint = () => {
    setIsHintOpen(true);
  };
  const applyAction = () => {
    onAttempt?.();
    applyBell.mutate(
      {
        action: bell.action,
        locale: selectPushLocale(i18n.language),
      },
      {
        onSuccess: (result) => {
          setDeviceId(result.deviceId);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <PushBell
        label={t(selectPushBellLabelKey(scope, bell.state))}
        look={selectPushBellLook(bell.state)}
        isPressed={bell.isOn}
        isPressable={bell.isPressable}
        onPress={bell.isHomeScreenStepMissing ? openHint : applyAction}
      />
      <Show when={isHintOpen}>
        <HomeScreenHint
          title={t('push.home-screen.title')}
          steps={HOME_SCREEN_STEP_KEYS.map((key) => t(key))}
          closeLabel={t('push.home-screen.close')}
          onClose={() => {
            setIsHintOpen(false);
          }}
        />
      </Show>
      <Show when={bell.isFailureShown}>
        <p role="alert" className="m-0 font-mono text-[12px] text-paper">
          {t('push.failed')}
        </p>
      </Show>
    </div>
  );
}
