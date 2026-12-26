import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { PageTitle } from '../atoms/PageTitle';
import { BackLink } from '../molecules/BackLink';
import { NotificationSettings } from './NotificationSettings';
import { PasskeySettings } from './PasskeySettings';
import { ScanSettings } from './ScanSettings';
import { SessionSettings } from './SessionSettings';

const ROOM_CLASS_NAME = [
  '[--room:clamp(0.0625rem,calc((var(--screen-frame-height)-var(--content)-var(--second-action,0rem))/var(--shares)),1rem)]',
  '[--content:19.75rem] short:[--content:19.25rem] [--shares:9.25]',
  'has-[[data-load-failed]]:[--content:24.625rem] short:has-[[data-load-failed]]:[--content:23.25rem]',
  'has-[[data-load-failed]]:[--shares:11.25] has-[[data-two-actions]]:[--second-action:3.25rem]',
  '[&>header]:pt-(--room) [&>header]:pb-[calc(var(--room)*1.25)]',
].join(' ');

// @FollowsBlueprint organism-shell
export function SettingsOverview(): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className={ROOM_CLASS_NAME}>
      <BackLink to="/" label={t('common.back')} />
      <PageTitle>{t('settings.title')}</PageTitle>
      <div className="flex flex-col gap-(--room)">
        <ScanSettings />
        <PasskeySettings />
        <NotificationSettings />
        <SessionSettings />
      </div>
    </div>
  );
}
