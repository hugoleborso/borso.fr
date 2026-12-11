import { useTranslation } from 'react-i18next';
import { Icon } from '../components/atoms/Icon';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import {
  buildCalendarDataUri,
  buildCalendarFileName,
} from '../components/organisms/calendar-file.utils';
import {
  hasSignedCurrentWaiver,
  isRegistrationConfirmed,
  selectRegistrationPath,
} from '../components/organisms/registration-status.core';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { formatRaceDate } from '../lib/formatters.utils';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyRegistration } from '../lib/queries/registration.queries';
import type { RaceEditionDto, RegistrationDto } from '../lib/race.types';

const ACCOUNT_PATH = '/compte';
const PAYMENT_PATH = '/paiement';
const CALENDAR_UID_DOMAIN = 'last-loop-lepin.borso.fr';

const OUTLINED_LINK_CLASS =
  'flex min-h-12 items-center justify-between gap-2 border-2 border-ink bg-bg-elev px-4 font-display text-[20px] font-black uppercase text-ink no-underline';

interface ConfirmedCardProps {
  readonly edition: RaceEditionDto;
  readonly registration: RegistrationDto;
  readonly runnerName: string;
  readonly locale: string;
}

function ConfirmedCard({ edition, registration, runnerName, locale }: ConfirmedCardProps) {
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
    <div className="flex flex-col gap-[18px]">
      <PageHeading eyebrow={t('confirmation.eyebrow')} title={t('confirmation.title')} />
      <div className="flex flex-col border-2 border-ink">
        <div className="flex items-center justify-between gap-3 bg-bg-elev p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-mono text-[11px] uppercase text-ink-3">
              {t('confirmation.runner')}
            </span>
            <span className="truncate text-[20px] font-bold">{runnerName}</span>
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
          <span>{formatRaceDate(new Date(edition.startsAt), locale)}</span>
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

// @FollowsBlueprint route-list-page
export function ConfirmationPage() {
  const { t, i18n } = useTranslation();
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const registration = useMyRegistration(edition?.slug ?? '', account !== null);
  const myRegistration = registration.data?.registration ?? null;
  const confirmed = listPresent(myRegistration).filter(isRegistrationConfirmed);
  const pending = listPresent(myRegistration).filter(
    (current) => !isRegistrationConfirmed(current),
  );
  const hasNoRegistration = registration.isSuccess && myRegistration === null;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {listPresent(edition).map((activeEdition) =>
        confirmed.map((current) =>
          listPresent(account).map((signedInAccount) => (
            <ConfirmedCard
              key={current.requestId}
              edition={activeEdition}
              registration={current}
              runnerName={signedInAccount.displayName}
              locale={i18n.language}
            />
          )),
        ),
      )}
      {pending.map((current) => (
        <div key={current.requestId} className="flex flex-col gap-3">
          <MonoNote>{t('confirmation.not-yet')}</MonoNote>
          <ActionLink href={selectRegistrationPath(current)}>
            {t('confirmation.see-my-registration')}
          </ActionLink>
        </div>
      ))}
      <Show when={hasNoRegistration}>
        <MonoNote>{t('confirmation.no-registration')}</MonoNote>
        <ActionLink href={selectRegistrationPath(null)}>{t('payment.go-to-shotgun')}</ActionLink>
      </Show>
    </div>
  );
}
