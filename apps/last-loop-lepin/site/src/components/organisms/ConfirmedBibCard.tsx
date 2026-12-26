import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatRaceDays } from '../../lib/formatters.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RaceEditionDto, RegistrationDto } from '../../lib/race.types';
import { Icon } from '../atoms/Icon';
import { PageHeading } from '../atoms/PageHeading';
import { Show } from '../atoms/Show';
import { ActionLink } from '../molecules/ActionLink';
import { buildCalendarDataUri, buildCalendarFileName } from './calendar-file.utils';
import { hasSignedCurrentWaiver } from './registration-status.core';

const ACCOUNT_PATH = '/compte';
const PAYMENT_PATH = '/paiement';
const CALENDAR_UID_DOMAIN = 'last-loop-lepin.borso.fr';
const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[20px]',
  long: 'text-[14px] lg:text-[20px]',
};

const OUTLINED_LINK_CLASS =
  'flex min-h-12 items-center justify-between gap-2 border-2 border-ink bg-bg-elev px-4 font-display text-[20px] font-black uppercase text-ink no-underline';

interface ConfirmedBibCardProps {
  readonly edition: RaceEditionDto;
  readonly registration: RegistrationDto;
  readonly runnerName: string;
  readonly locale: string;
}

// @FollowsBlueprint organism-presentational
export function ConfirmedBibCard({
  edition,
  registration,
  runnerName,
  locale,
}: ConfirmedBibCardProps) {
  const { t } = useTranslation();
  const calendarEvent = {
    uid: `${registration.paymentReference}@${CALENDAR_UID_DOMAIN}`,
    title: edition.displayName,
    location: t('spectator.location'),
    description: t('confirmation.calendar-description', { bib: registration.bibLabel ?? '' }),
    startsAt: edition.startsAt,
    endsAt: edition.endsAt,
    stampedAt: registration.requestedAt,
  };

  return (
    <div className="flex flex-col gap-[18px] short:gap-2">
      <PageHeading eyebrow={t('confirmation.eyebrow')} title={t('confirmation.title')} />
      <div className="flex flex-col border-2 border-ink">
        <div className="flex items-center justify-between gap-3 bg-bg-elev p-4 short:py-2">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-mono text-[11px] uppercase text-ink-3">
              {t('confirmation.runner')}
            </span>
            <span
              className={clsx(
                'break-words leading-tight font-bold',
                NAME_CLASS_BY_SIZE[selectNameSize(runnerName)],
              )}
            >
              {runnerName}
            </span>
          </div>
          {listPresent(registration.bibLabel).map((bibLabel) => (
            <span
              key="bib"
              className="font-display text-[40px] font-black leading-none text-forest"
              aria-label={t('confirmation.bib', { bib: bibLabel })}
            >
              {bibLabel}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap justify-between gap-2 bg-sky px-4 py-2 font-mono text-[12px] uppercase">
          <span>
            {formatRaceDays(new Date(edition.startsAt), new Date(edition.endsAt), locale)}
          </span>
          <span>{t('spectator.location')}</span>
        </div>
      </div>
      <Show when={!hasSignedCurrentWaiver(registration.waiver)}>
        <ActionLink href={PAYMENT_PATH}>{t('confirmation.sign-waiver')}</ActionLink>
      </Show>
      {listPresent(registration.whatsappUrl).map((whatsappUrl) => (
        <a
          key="whatsapp"
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={OUTLINED_LINK_CLASS}
        >
          {t('confirmation.whatsapp')}
          <Icon name="chat-bubble" size={22} />
        </a>
      ))}
      <a
        href={buildCalendarDataUri(calendarEvent)}
        download={buildCalendarFileName(edition.slug)}
        className={OUTLINED_LINK_CLASS}
      >
        {t('confirmation.calendar')}
        <Icon name="calendar" />
      </a>
      <ActionLink href={ACCOUNT_PATH}>{t('confirmation.my-account')}</ActionLink>
    </div>
  );
}
