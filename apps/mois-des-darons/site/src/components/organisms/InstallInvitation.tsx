/** @Feature shell */

import { useTranslation } from 'react-i18next';
import { readDeviceDisplay } from '../../lib/display-mode.adapter';
import { storeInstallDismissal, useIsInstallDismissed } from '../../lib/install-dismissal.store';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { InstallSteps } from '../molecules/InstallSteps';
import { isInvitationShown } from './install-invitation.core';

// @FollowsBlueprint organism-presentational
export function InstallInvitation() {
  const { t } = useTranslation();
  const isDismissed = useIsInstallDismissed();
  if (!isInvitationShown(readDeviceDisplay(), isDismissed)) return null;
  return (
    <aside
      data-install-invitation
      aria-label={t('install.title')}
      className="sticky bottom-[calc(env(safe-area-inset-bottom)+var(--bar-height))] z-10 flex h-(--install-height) items-center gap-2 border-b-4 border-butter bg-ink pr-2 pl-5 text-butter beside-sideways-board:hidden with-offer:hidden lg:bottom-0 [&>button]:size-11"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display text-base leading-none uppercase">{t('install.title')}</span>
        <InstallSteps size="bar" />
      </span>
      <Button
        variant="strong"
        size="icon"
        aria-label={t('common.close')}
        title={t('common.close')}
        onClick={storeInstallDismissal}
      >
        <Icon name="close" />
      </Button>
    </aside>
  );
}
