import { useTranslation } from 'react-i18next';

// @FollowsBlueprint atom-plain
export function FailedSendNotice() {
  const { t } = useTranslation('lobby');
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center pt-safe">
      <p
        role="alert"
        className="animate-pop bg-parchment-light text-no shadow-panel mx-3 mt-2 rounded-full px-3 py-1 text-sm"
      >
        {t('failed')}
      </p>
    </div>
  );
}
