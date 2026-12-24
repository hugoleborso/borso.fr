import { useTranslation } from 'react-i18next';

interface MapCreditButtonProps {
  readonly isShown: boolean;
  readonly onToggle: () => void;
}

// @FollowsBlueprint atom-plain
export function MapCreditButton({ isShown, onToggle }: MapCreditButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-expanded={isShown}
      aria-label={t('course-map.credit')}
      title={t('course-map.credit')}
      onClick={onToggle}
      className="absolute right-2 bottom-2 z-1001 flex h-11 w-11 items-center justify-center border-2 border-ink bg-bg-elev font-mono text-[18px] text-ink"
    >
      ©
    </button>
  );
}
