import { useTranslation } from 'react-i18next';

// @FollowsBlueprint molecule-presentational
export function Wordmark() {
  const { t } = useTranslation();
  return (
    <span className="flex items-center gap-2.5 font-display text-[1.75rem] leading-[1.2] whitespace-nowrap uppercase">
      {t('wordmark.top')}{' '}
      <span className="-rotate-3 bg-brick px-2.5 py-0.5 text-paper">{t('wordmark.main')}</span>
    </span>
  );
}
