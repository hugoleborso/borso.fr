import { useTranslation } from 'react-i18next';

interface MapCreditButtonProps {
  readonly isShown: boolean;
  readonly creditId: string;
  readonly onToggle: () => void;
}

// @FollowsBlueprint atom-plain
export function MapCreditButton({ isShown, creditId, onToggle }: MapCreditButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-expanded={isShown}
      aria-controls={creditId}
      aria-label={t('course-map.credit')}
      title={t('course-map.credit')}
      onClick={onToggle}
      className="absolute right-2 with-offer:short:right-[60px] bottom-2 z-1001 flex h-11 w-11 items-center justify-center border-2 border-ink bg-bg-elev font-mono text-[18px] text-ink"
    >
      ©
    </button>
  );
}
