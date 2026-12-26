import { useTranslation } from 'react-i18next';
import { Checkbox } from '../atoms/Checkbox';
import { LegalTextLink } from './LegalTextLink';

interface WaiverConsentProps {
  readonly id: string;
  readonly isChecked: boolean;
  readonly onCheckedChange: (isChecked: boolean) => void;
}

// @FollowsBlueprint organism-presentational
export function WaiverConsent({ id, isChecked, onCheckedChange }: WaiverConsentProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-2 border-2 border-ink bg-bg-elev px-3 py-1 short:py-0">
      <label
        htmlFor={id}
        className="flex min-h-11 items-center gap-2 text-[14px] font-semibold leading-tight"
      >
        <Checkbox id={id} isChecked={isChecked} onCheckedChange={onCheckedChange} />
        {t('waiver.consent')}
      </label>
      <LegalTextLink document="waiver">{t('waiver.read-link')}</LegalTextLink>
    </div>
  );
}
