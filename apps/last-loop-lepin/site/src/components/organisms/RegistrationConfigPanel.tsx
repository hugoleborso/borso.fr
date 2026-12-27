import type { Dispatch, SetStateAction } from 'react';
import { listPresent } from '../../lib/optional.utils';
import { useAdminEditionSettings } from '../../lib/queries/edition-settings.queries';
import type { RaceEditionDto } from '../../lib/race.types';
import { WhenRead } from '../molecules/WhenRead';
import type { AdminErrorMessage } from './admin-errors.core';
import { RegistrationSettingsForm } from './RegistrationSettingsForm';

interface RegistrationConfigPanelProps {
  readonly edition: RaceEditionDto;
  readonly locale: string;
  readonly signedInEmail: string;
  readonly onFailureChange: Dispatch<SetStateAction<AdminErrorMessage | null>>;
}

// @FollowsBlueprint organism-query-owning
export function RegistrationConfigPanel({
  edition,
  locale,
  signedInEmail,
  onFailureChange,
}: RegistrationConfigPanelProps) {
  const settings = useAdminEditionSettings(edition.slug);
  return (
    <WhenRead isRead={settings.data !== undefined}>
      {listPresent(settings.data?.settings).map((loadedSettings) => (
        <RegistrationSettingsForm
          key={loadedSettings.editionSlug}
          settings={loadedSettings}
          locale={locale}
          signedInEmail={signedInEmail}
          onFailureChange={onFailureChange}
        />
      ))}
    </WhenRead>
  );
}
