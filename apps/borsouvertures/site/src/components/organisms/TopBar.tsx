import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/atoms/BrandMark';
import { IconButton } from '@/components/molecules/IconButton';
import { SessionExpiredBanner } from '@/components/molecules/SessionExpiredBanner';
import { useAccountSession } from '@/lib/queries/account.queries';
import { hasRoomForABand } from '@/navigation/app-screen.core';
import { useAppScreen } from '@/navigation/navigation.store';
import { isSessionExpiryShown } from '@/review/sync.core';
import { useSyncStatus } from '@/review/sync.store';
import { SettingsSheet } from './SettingsSheet';

type SettingsEntry = 'gear' | 'sign-in';

// @FollowsBlueprint organism-presentational
export function TopBar() {
  const { t } = useTranslation();
  const session = useAccountSession();
  const [settingsEntry, setSettingsEntry] = useState<SettingsEntry | null>(null);
  const syncStatus = useSyncStatus();
  const screen = useAppScreen();
  const isSessionExpired =
    isSessionExpiryShown(syncStatus, session.data) && hasRoomForABand(screen);

  return (
    <>
      <header className="relative z-10 flex items-center justify-between gap-3 h-12">
        <h1 className="flex items-center gap-2.5 text-brand font-heading font-heavy">
          <BrandMark />
          {t('top-bar.brand')}
        </h1>
        <IconButton
          label={t('top-bar.settings')}
          icon="settings"
          onActivate={() => setSettingsEntry('gear')}
        />
      </header>
      {isSessionExpired ? (
        <SessionExpiredBanner onSignIn={() => setSettingsEntry('sign-in')} />
      ) : null}
      {settingsEntry === null ? null : (
        <SettingsSheet
          isOpenedOnSignIn={settingsEntry === 'sign-in'}
          onClose={() => setSettingsEntry(null)}
        />
      )}
    </>
  );
}
