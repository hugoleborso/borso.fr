import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { PageTitle } from '../atoms/PageTitle';
import { BackLink } from '../molecules/BackLink';
import { NotificationSettings } from './NotificationSettings';
import { PasskeySettings } from './PasskeySettings';
import { ScanSettings } from './ScanSettings';
import { SessionSettings } from './SessionSettings';

// @FollowsBlueprint organism-shell
export function SettingsOverview(): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <BackLink to="/" label={t('common.back')} />
      <PageTitle>{t('settings.title')}</PageTitle>
      <div className="flex flex-col gap-4">
        <ScanSettings />
        <PasskeySettings />
        <NotificationSettings />
        <SessionSettings />
      </div>
    </>
  );
}
