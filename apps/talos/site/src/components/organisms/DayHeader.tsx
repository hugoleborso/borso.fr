import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../atoms/button.variants';
import { Icon } from '../atoms/Icon';
import { PageTitle } from '../atoms/PageTitle';
import { TextViewer } from '../atoms/TextViewer';
import { DISPLAY_LOCALE, formatLongDay, toIsoDay } from '../../lib/calendar-day.utils';
import { useDayPlan } from '../../lib/queries/day-plan.queries';

function PlaceLine({ place }: { readonly place: string }): JSX.Element {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-opens-text=""
        onClick={() => setIsOpen(true)}
        className="relative block w-full p-0 border-0 bg-transparent font-[inherit] text-[inherit] text-left cursor-pointer after:absolute after:inset-x-0 after:-inset-y-3"
      >
        <span className="block truncate">{place}</span>
      </button>
      {isOpen ? (
        <TextViewer
          title={place}
          isTitleShown={false}
          closeLabel={t('common.close')}
          onClose={() => setIsOpen(false)}
        >
          <p className="m-0 text-reading text-ink">{place}</p>
        </TextViewer>
      ) : null}
    </>
  );
}

// @FollowsBlueprint organism-query-owning
export function DayHeader(): JSX.Element {
  const { t } = useTranslation();
  const dayPlan = useDayPlan();
  const plan = dayPlan.data?.plan ?? null;
  const place = plan?.place ?? null;
  return (
    <PageTitle
      hasMark
      {...(place === null
        ? {}
        : {
            overline: <PlaceLine place={place} />,
          })}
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
