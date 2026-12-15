import { listPresent } from '../../lib/optional.utils';
import { useAdminEditionSettings } from '../../lib/queries/edition-settings.queries';
import type { RaceEditionDto } from '../../lib/race.types';
import { RegistrationSettingsForm } from './RegistrationSettingsForm';

interface RegistrationConfigPanelProps {
  readonly edition: RaceEditionDto;
  readonly locale: string;
  readonly signedInEmail: string;
}

// @FollowsBlueprint organism-query-owning
export function RegistrationConfigPanel({
  edition,
  locale,
  signedInEmail,
}: RegistrationConfigPanelProps) {
  const settings = useAdminEditionSettings(edition.slug);
  return listPresent(settings.data?.settings).map((loadedSettings) => (
    <RegistrationSettingsForm
      key={loadedSettings.editionSlug}
      settings={loadedSettings}
      locale={locale}
      signedInEmail={signedInEmail}
    />
  ));
}
