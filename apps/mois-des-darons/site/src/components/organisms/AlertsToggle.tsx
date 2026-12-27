/** @Feature alerts */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readPushCapabilities } from '../../lib/push-subscription.adapter';
import { useAreAlertsOn, useSwitchAlerts } from '../../lib/queries/push.queries';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { Switch } from '../atoms/Switch';
import { InstallSteps } from '../molecules/InstallSteps';
import { Sheet } from '../molecules/Sheet';
import {
  isAlertsSwitchLocked,
  selectAlertsNoteKey,
  selectAlertsState,
} from './push-permission.core';

// @FollowsBlueprint organism-mutation-panel
export function AlertsToggle() {
  const { t } = useTranslation();
  const [isInvited, setIsInvited] = useState(false);
  const alerts = useAreAlertsOn();
  const switchAlerts = useSwitchAlerts();
  const state = selectAlertsState(readPushCapabilities(), alerts.data ?? false);
  const noteKey = selectAlertsNoteKey(state);
  const isInstallNeeded = state === 'needs-install';
  const isUnread = state === 'off' && alerts.data === undefined;
  const failure = switchAlerts.error;
  const note = noteKey === null ? null : t(noteKey);

  return (
    <>
      <ListRow
        leading={<Icon name="alert" className="size-7 shrink-0" />}
        title={t('alerts.label')}
        detail={failure === null ? (note ?? undefined) : <FailureNote failure={failure} />}
        end={
          <Switch
            label={t('alerts.label')}
            isOn={state === 'on'}
            isDisabled={isAlertsSwitchLocked(state) || switchAlerts.isPending || isUnread}
            onChange={(isWanted) => {
              if (isInstallNeeded) setIsInvited(true);
              else switchAlerts.mutate(isWanted);
            }}
          />
        }
      />
      {isInvited ? (
        <Sheet
          title={t('install.title')}
          onClose={() => {
            setIsInvited(false);
          }}
        >
          <p className="text-[1.0625rem] font-medium">{t('alerts.install')}</p>
          <span className="flex min-h-16 items-center bg-sunk px-4">
            <InstallSteps size="panel" />
          </span>
        </Sheet>
      ) : null}
    </>
  );
}
