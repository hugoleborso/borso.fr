import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readPushCapabilities } from '../../lib/push-subscription.adapter';
import {
  readKnownDeviceId,
  type useApplyPushBell,
  useDeviceSubscription,
} from '../../lib/queries/push.queries';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { HomeScreenHint } from '../molecules/HomeScreenHint';
import {
  isPushBellOn,
  isPushBellPressable,
  selectPushBellAction,
  selectPushBellState,
  selectPushLocale,
  selectPushPermission,
  shouldExplainHomeScreen,
} from './push-permission.core';

const FOLLOW_ALERT_SCOPE = 'my-registration';

const HOME_SCREEN_STEP_KEYS = [
  'push.home-screen.step-1',
  'push.home-screen.step-2',
  'push.home-screen.step-3',
] as const;

const TRACK_CLASS_BY_LOOK = { on: 'bg-forest', off: 'bg-card' } as const;
const KNOB_CLASS_BY_LOOK = { on: 'left-[25px]', off: 'left-[3px]' } as const;

interface FollowAlertSwitchProps {
  readonly applyBell: ReturnType<typeof useApplyPushBell>;
  readonly isLatestAction: boolean;
  readonly onAttempt: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function FollowAlertSwitch({
  applyBell,
  isLatestAction,
  onAttempt,
}: FollowAlertSwitchProps) {
  const { t, i18n } = useTranslation();
  const [deviceId, setDeviceId] = useState(readKnownDeviceId);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const subscription = useDeviceSubscription(deviceId);
  const permission = selectPushPermission(readPushCapabilities());
  const isOn = isPushBellOn(FOLLOW_ALERT_SCOPE, subscription.data?.subscription ?? null);
  const state = selectPushBellState({
    permission,
    isSubscribed: isOn,
    isPending: applyBell.isPending,
  });
  const look = isOn ? 'on' : 'off';
  const isHomeScreenStepMissing = shouldExplainHomeScreen(permission);
  const openHint = () => {
    setIsHintOpen(true);
  };
  const applyAction = () => {
    onAttempt();
    applyBell.mutate(
      {
        action: selectPushBellAction(FOLLOW_ALERT_SCOPE, isOn),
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
      <div className="flex min-h-11 items-center gap-2.5 font-mono text-[13px] uppercase">
        <Icon name="bell" />
        <span className="flex-1">{t('follow.sheet.alert')}</span>
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-label={t('follow.sheet.alert-label')}
          disabled={!isPushBellPressable(state)}
          className={clsx(
            'relative h-[30px] w-[52px] shrink-0 border-2 border-ink p-0 disabled:opacity-50',
            TRACK_CLASS_BY_LOOK[look],
          )}
          onClick={isHomeScreenStepMissing ? openHint : applyAction}
        >
          <span
            className={clsx(
              'absolute top-[3px] h-5 w-5 border-2 border-ink bg-card',
              KNOB_CLASS_BY_LOOK[look],
            )}
          />
        </button>
      </div>
      <Show when={state === 'blocked'}>
        <p className="m-0 font-mono text-[11px] uppercase text-ink-3">{t('push.bell.blocked')}</p>
      </Show>
      <Show when={state === 'unsupported'}>
        <p className="m-0 font-mono text-[11px] uppercase text-ink-3">
          {t('push.bell.unsupported')}
        </p>
      </Show>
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
      <Show when={applyBell.isError && isLatestAction}>
        <p role="alert" className="m-0 font-mono text-[12px] text-danger">
          {t('push.failed')}
        </p>
      </Show>
    </div>
  );
}
