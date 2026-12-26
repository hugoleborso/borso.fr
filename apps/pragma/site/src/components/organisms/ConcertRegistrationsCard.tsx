/** @Feature concert-registrations */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import {
  type ConcertRegistrationEntry,
  useAreFriendsOutOfReach,
  useAreRegistrationsWritten,
  useConcertRegistrations,
  useDrawWinners,
  useRemoveConcertRegistration,
} from '../../lib/queries/concert-friends.queries';
import { isAlreadyDrawn, selectDrawErrorKey } from '../../lib/queries/draw-refusal.core';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Chip } from '../atoms/Chip';
import { EmailAddress } from '../atoms/EmailAddress';
import { Icon } from '../atoms/Icon';
import { allowEmailBreaks } from '../../lib/email-breaks.utils';
import { Input } from '../atoms/Input';
import { OfflineStandIn } from '../atoms/OfflineStandIn';
import { FailureSentence } from '../molecules/FailureSentence';
import { ConfirmDialog } from '../molecules/ConfirmDialog';
import { PinnedControls } from '../atoms/PinnedControls';
import {
  isWinner,
  selectRegistrationsView,
  selectRemovalQuestionKey,
} from './registration-search.core';

export interface ConcertRegistrationsCardProps {
  readonly sessionId: string;
  readonly pinnedArea: HTMLElement | null;
}

interface RegistrationRowProps {
  readonly registration: ConcertRegistrationEntry;
  readonly isRemovable: boolean;
  readonly onRemove: (registration: ConcertRegistrationEntry) => void;
}

function RegistrationRow({
  registration,
  isRemovable,
  onRemove,
}: RegistrationRowProps): JSX.Element {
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
        disabled={!isRemovable}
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
  const hasWon = isWinner(registration);
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium text-ink">
        <span className="min-w-0 break-words">{registration.firstName}</span>
        {hasWon ? (
          <Badge tone="accent" size="md">
            {t('sessions.winner')}
          </Badge>
        ) : null}
      </span>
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
  const remove = useRemoveConcertRegistration(sessionId);
  const [registrationToRemove, setRegistrationToRemove] = useState<ConcertRegistrationEntry | null>(
    null,
  );
  const draw = useDrawWinners(sessionId);
  const [isRedrawAsked, setIsRedrawAsked] = useState(false);
  const [isWinnersFilterOn, setIsWinnersFilterOn] = useState(false);
  const [query, setQuery] = useState('');
  const isOutOfReach = useAreFriendsOutOfReach(sessionId);
  const registeredPeople = isOutOfReach ? [] : (registrations.data?.registrations ?? []);
  const { shown, winnerCount, hasWinners, isWinnersOnly } = selectRegistrationsView(
    registeredPeople,
    query,
    isWinnersFilterOn,
  );
  const drawErrorKey = selectDrawErrorKey(draw.error);
  const isWriting = useAreRegistrationsWritten();

  const confirmRemoval = (registration: ConcertRegistrationEntry): void => {
    draw.reset();
    remove.mutate({ sessionId, registrationId: registration.id });
    setRegistrationToRemove(null);
  };

  const showWinnersAlone = (): void => {
    setQuery('');
    setIsWinnersFilterOn(true);
  };

  const showWinnersAlreadyDrawn = (error: unknown): void => {
    const isDrawAlreadyMade = isAlreadyDrawn(error);
    if (isDrawAlreadyMade) showWinnersAlone();
  };

  const drawWinners = (isRedraw: boolean): void => {
    setIsRedrawAsked(false);
    remove.reset();
    draw.mutate(
      { replacesWinners: isRedraw },
      { onSuccess: showWinnersAlone, onError: showWinnersAlreadyDrawn },
    );
  };

  const drawOrAskFirst = (): void => {
    if (hasWinners) {
      setIsRedrawAsked(true);
      return;
    }
    drawWinners(false);
  };

  return (
    <>
      <PinnedControls area={pinnedArea}>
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
                className="pr-1 pl-9"
              />
            </div>
          )}
          {hasWinners ? (
            <Chip
              pressed={isWinnersOnly}
              onPress={() => setIsWinnersFilterOn(!isWinnersOnly)}
              className="shrink-0"
            >
              <span>{t('sessions.winnersFilter')}</span>
              <span className="tabular-nums">{winnerCount}</span>
            </Chip>
          ) : null}
          <Button
            icon="bolt"
            variant="secondary"
            labelDisplay="wide-only"
            needsNetwork={isOutOfReach}
            className="shrink-0"
            disabled={registeredPeople.length === 0 || isWriting}
            onClick={drawOrAskFirst}
          >
            {t('sessions.drawWinners')}
          </Button>
        </div>
        <FailureSentence error={draw.error}>
          {drawErrorKey === null ? null : t(drawErrorKey)}
        </FailureSentence>
        <FailureSentence error={remove.error}>
          {remove.isError ? t('sessions.registrationRemoveFailed') : null}
        </FailureSentence>
      </PinnedControls>
      {isOutOfReach ? <OfflineStandIn /> : null}
      {registeredPeople.length === 0 && !isOutOfReach ? (
        <ReadStatus outcome={selectReadOutcome([registrations])}>
          <p className="m-0 text-meta text-ink-soft">{t('sessions.registrationsEmpty')}</p>
        </ReadStatus>
      ) : null}
      {registeredPeople.length > 0 && shown.length === 0 ? (
        <p className="m-0 text-meta text-ink-soft">
          {t('sessions.registrationsNoMatch', { query: query.trim() })}
        </p>
      ) : null}
      {shown.length === 0 ? null : (
        <Card className="px-4 py-2">
          <ul
            aria-label={t('sessions.registrationsListLabel')}
            className="m-0 flex list-none flex-col p-0"
          >
            {shown.map((registration) => (
              <RegistrationRow
                key={registration.id}
                registration={registration}
                isRemovable={!isWriting}
                onRemove={setRegistrationToRemove}
              />
            ))}
          </ul>
        </Card>
      )}
      {isRedrawAsked ? (
        <ConfirmDialog
          question={t('sessions.drawAgainConfirm')}
          confirmLabel={t('sessions.drawAgain')}
          confirmIcon="bolt"
          onConfirm={() => drawWinners(true)}
          onCancel={() => setIsRedrawAsked(false)}
        />
      ) : null}
      {registrationToRemove === null ? null : (
        <ConfirmDialog
          question={t(selectRemovalQuestionKey(registrationToRemove), {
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
