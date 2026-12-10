import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../atoms/button.variants';
import { Icon } from '../atoms/Icon';
import { PageTitle } from '../atoms/PageTitle';
import { DISPLAY_LOCALE, formatLongDay, toIsoDay } from '../../lib/calendar-day.utils';
import { useDayPlan } from '../../lib/queries/day-plan.queries';

// @FollowsBlueprint organism-query-owning
export function DayHeader(): JSX.Element {
  const { t } = useTranslation();
  const dayPlan = useDayPlan();
  const plan = dayPlan.data?.plan ?? null;
  const place = plan?.place ?? null;
  return (
    <PageTitle
      hasMark
      {...(place === null ? {} : { overline: place })}
      trailing={
        <Link
          to="/settings"
          aria-label={t('settings.open')}
          className={buttonVariants({ variant: 'quiet', size: 'icon', className: 'shrink-0' })}
        >
          <Icon name="settings" size={22} />
        </Link>
      }
    >
      <span className="block text-(length:--text-focus) leading-(--text-focus--line-height) first-letter:uppercase">
        {formatLongDay(plan?.date ?? toIsoDay(new Date()), DISPLAY_LOCALE)}
      </span>
    </PageTitle>
  );
}
