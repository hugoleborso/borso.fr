import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ThemeToggle } from '../molecules/ThemeToggle';

// @FollowsBlueprint organism-presentational
export function AccountPreferences() {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="m-0 font-mono text-[12px] font-semibold uppercase tracking-[2px]"
      >
        {t('account.preferences')}
      </h2>
      <ThemeToggle />
    </section>
  );
}
