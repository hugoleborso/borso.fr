/** @Feature concert-registrations */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type ConcertRegistrationEntry,
  useConcertRegistrations,
  useRemoveConcertRegistration,
} from '../../lib/queries/concert-registrations.queries';
import { pickDrawWinners } from '../../routes/concerts/concert-public-page.core';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { EmailAddress } from '../atoms/EmailAddress';
import { Icon } from '../atoms/Icon';
import { allowEmailBreaks } from '../../lib/email-breaks.utils';
import { Input } from '../atoms/Input';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { PinnedControls } from '../atoms/PinnedControls';
import { filterRegistrations } from './registration-search.core';

export interface ConcertRegistrationsCardProps {
  readonly sessionId: string;
  readonly pinnedArea: HTMLElement | null;
}

interface RegistrationRowProps {
  readonly registration: ConcertRegistrationEntry;
  readonly onRemove: (registration: ConcertRegistrationEntry) => void;
}

function RegistrationRow({ registration, onRemove }: RegistrationRowProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <li className="flex items-start gap-2 border-t border-rule py-2 first:border-t-0">
      <div className="flex min-w-0 flex-auto flex-col gap-0.5">
        <RegistrationDetails registration={registration} />
      </div>
      <Button
        icon="trash"
        variant="quiet"
        className="shrink-0 text-danger"
        aria-label={t('sessions.registrationRemoveLabel', { name: registration.firstName })}
        onClick={() => onRemove(registration)}
      >
        {t('sessions.registrationRemove')}
      </Button>
    </li>
  );
}

interface RegistrationDetailsProps {
  readonly registration: ConcertRegistrationEntry;
}

function RegistrationDetails({ registration }: RegistrationDetailsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <span className="font-medium text-ink">{registration.firstName}</span>
      <span className="break-words text-meta text-ink-soft">
        <EmailAddress address={registration.email} />
      </span>
      {registration.comingFor === null ? null : (
        <span className="text-meta text-ink-soft">
          {t('sessions.comingFor', { name: registration.comingFor.firstName })}
        </span>
      )}
      {registration.wishedSong === null ? null : (
        <span className="text-meta text-ink-soft">
          {t('sessions.wishedSong', {
            title: registration.wishedSong.title,
            artist: registration.wishedSong.artist,
          })}
        </span>
      )}
    </>
  );
}

// @FollowsBlueprint organism-query-owning
export function ConcertRegistrationsCard({
  sessionId,
  pinnedArea,
}: ConcertRegistrationsCardProps): JSX.Element {
  const { t } = useTranslation();
  const registrations = useConcertRegistrations(sessionId);
  const remove = useRemoveConcertRegistration();
  const [registrationToRemove, setRegistrationToRemove] = useState<ConcertRegistrationEntry | null>(
    null,
  );
  const [winners, setWinners] = useState<readonly ConcertRegistrationEntry[]>([]);
  const [query, setQuery] = useState('');
  const registeredPeople = registrations.data?.registrations ?? [];
  const shownRegistrations = filterRegistrations(registeredPeople, query);
  const listedIds = new Set(registeredPeople.map((registration) => registration.id));
  const listedWinners = winners.filter((winner) => listedIds.has(winner.id));

  const confirmRemoval = (registration: ConcertRegistrationEntry): void => {
    remove.mutate({ sessionId, registrationId: registration.id });
    setRegistrationToRemove(null);
  };

  const draw = (): void => {
    setWinners(pickDrawWinners(registeredPeople, Math.random));
  };

  return (
    <>
      <PinnedControls area={pinnedArea}>
        {listedWinners.length === 0 ? null : (
          <p
            className="m-0 break-words rounded-md bg-accent-soft px-2 py-2 sm:px-3 text-meta text-ink"
            role="status"
          >
            <b className="font-semibold">{t('sessions.winnersTitle')}</b>{' '}
            {listedWinners.map((winner, index) => (
              <span key={winner.id}>
                {index === 0 ? null : ', '}
                {winner.firstName}
                <span className="max-sm:sr-only">
                  {' ('}
                  <EmailAddress address={winner.email} />)
                </span>
              </span>
            ))}
          </p>
        )}
        <div className="flex items-center gap-2">
          {registeredPeople.length === 0 ? null : (
            <div className="relative min-w-0 flex-auto">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft">
                <Icon name="search" />
              </span>
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('sessions.registrationsSearch')}
                aria-label={t('sessions.registrationsSearch')}
                className="pl-9"
              />
            </div>
          )}
          <Button
            icon="bolt"
            variant="secondary"
            labelDisplay="wide-only"
            disabled={registeredPeople.length === 0}
            onClick={draw}
          >
            {t('sessions.drawWinners')}
          </Button>
        </div>
      </PinnedControls>
      {remove.isError ? (
        <p className="m-0 text-meta text-danger" role="alert">
          {t('sessions.registrationRemoveFailed')}
        </p>
      ) : null}
      {registeredPeople.length === 0 ? (
        <p className="m-0 text-meta text-ink-soft">{t('sessions.registrationsEmpty')}</p>
      ) : null}
      {registeredPeople.length > 0 && shownRegistrations.length === 0 ? (
        <p className="m-0 text-meta text-ink-soft">
          {t('sessions.registrationsNoMatch', { query: query.trim() })}
        </p>
      ) : null}
      {shownRegistrations.length === 0 ? null : (
        <Card className="px-4 py-2">
          <ul
            aria-label={t('sessions.registrationsListLabel')}
            className="m-0 flex list-none flex-col p-0"
          >
            {shownRegistrations.map((registration) => (
              <RegistrationRow
                key={registration.id}
                registration={registration}
                onRemove={setRegistrationToRemove}
              />
            ))}
          </ul>
        </Card>
      )}
      {registrationToRemove === null ? null : (
        <ConfirmDialog
          question={t('sessions.registrationRemoveConfirm', {
            name: registrationToRemove.firstName,
            email: allowEmailBreaks(registrationToRemove.email),
          })}
          confirmLabel={t('sessions.registrationRemove')}
          onConfirm={() => confirmRemoval(registrationToRemove)}
          onCancel={() => setRegistrationToRemove(null)}
        />
      )}
    </>
  );
}
