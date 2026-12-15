import { useTranslation } from 'react-i18next';
import { Checkbox } from '../atoms/Checkbox';
import { TextLink } from '../atoms/TextLink';

const WAIVER_PATH = '/reglement';

interface WaiverConsentProps {
  readonly id: string;
  readonly isChecked: boolean;
  readonly onCheckedChange: (isChecked: boolean) => void;
}

// @FollowsBlueprint molecule-presentational
export function WaiverConsent({ id, isChecked, onCheckedChange }: WaiverConsentProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2 border-2 border-ink bg-bg-elev p-3 sm:flex-row sm:items-center sm:justify-between">
      <label htmlFor={id} className="flex min-h-11 items-center gap-3 text-[15px] font-semibold">
        <Checkbox id={id} isChecked={isChecked} onCheckedChange={onCheckedChange} />
        {t('waiver.consent')}
      </label>
      <TextLink href={WAIVER_PATH}>{t('waiver.read-link')}</TextLink>
    </div>
  );
}
