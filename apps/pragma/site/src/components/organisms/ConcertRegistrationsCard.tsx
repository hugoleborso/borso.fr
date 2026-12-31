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
import { RecordName } from '../atoms/RecordName';
import {
  describeRegistrationsCard,
  isDrawHeld,
  isWinner,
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
    <li className="flex items-start gap-2 border-t border-rule py-2 low-phone:grid low-phone:grid-cols-[minmax(0,1fr)_auto] low-phone:items-center low-phone:gap-y-0.5 low-phone:py-1 first:border-t-0">
      <div className="flex min-w-0 flex-auto flex-col gap-0.5 low-phone:contents">
        <RegistrationDetails registration={registration} />
      </div>
      <Button
        icon="trash"
        variant="quiet"
        className="shrink-0 text-danger low-phone:col-start-2 low-phone:row-start-1"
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
        <RecordName name={registration.firstName} keptLines="one" />
        {hasWon ? (
          <Badge tone="accent" size="md">
            {t('sessions.winner')}
          </Badge>
        ) : null}
      </span>
      <RecordName
        name={registration.email}
        keptLines="one"
        className="text-meta text-ink-soft low-phone:col-span-full low-phone:break-all"
      >
        <EmailAddress address={registration.email} />
      </RecordName>
      {registration.comingFor === null ? null : (
        <RecordName
          name={t('sessions.comingFor', { name: registration.comingFor.firstName })}
          namesInSentence={[registration.comingFor.firstName]}
          keptLines="one"
          className="text-meta text-ink-soft low-phone:col-span-full"
        />
      )}
      {registration.wishedSong === null ? null : (
        <RecordName
          name={t('sessions.wishedSong', {
            title: registration.wishedSong.title,
            artist: registration.wishedSong.artist,
          })}
          namesInSentence={[registration.wishedSong.title, registration.wishedSong.artist]}
          keptLines="one"
          className="text-meta text-ink-soft low-phone:col-span-full"
        />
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
  const isWriting = useAreRegistrationsWritten();
  const view = describeRegistrationsCard({
    registrations: registrations.data?.registrations,
    isOutOfReach,
    isWriting,
    query,
    isWinnersFilterOn,
  });
  const isDrawDisabled = isDrawHeld({
    registrations: registrations.data?.registrations,
    isOutOfReach,
    isWriting,
  });
  const { shown, winnerCount, hasWinners, isWinnersOnly } = view;
  const drawErrorKey = selectDrawErrorKey(draw.error);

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
        <div className="flex flex-wrap items-center gap-2">
          {view.isSearchShown ? (
            <div className="relative min-w-36 flex-1">
              <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-ink-soft">
                <Icon name="search" />
              </span>
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('sessions.registrationsSearch')}
                aria-label={t('sessions.registrationsSearch')}
                className="pr-1 pl-8"
              />
            </div>
          ) : null}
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
            disabled={isDrawDisabled}
            onClick={drawOrAskFirst}
          >
            {t('sessions.drawWinners')}
          </Button>
        </div>
        <FailureSentence error={draw.error}>
          {drawErrorKey === null ? null : t(drawErrorKey)}
        </FailureSentence>
        <FailureSentence error={remove.error}>
          {remove.error === null ? null : t('sessions.registrationRemoveFailed')}
        </FailureSentence>
      </PinnedControls>
      {isOutOfReach ? <OfflineStandIn /> : null}
      {view.isEmptyNoted ? (
        <ReadStatus outcome={selectReadOutcome([registrations])}>
          <p className="m-0 text-meta text-ink-soft">{t('sessions.registrationsEmpty')}</p>
        </ReadStatus>
      ) : null}
      {view.isNoMatchNoted ? (
        <p className="m-0 text-meta text-ink-soft">
          {t('sessions.registrationsNoMatch', { query: query.trim() })}
        </p>
      ) : null}
      {shown.length === 0 ? null : (
        <Card className="px-4 py-2 low-phone-with-strip:py-0">
          <ul
            aria-label={t('sessions.registrationsListLabel')}
            className="m-0 flex list-none flex-col p-0"
          >
            {shown.map((registration) => (
              <RegistrationRow
                key={registration.id}
                registration={registration}
                // eslint-disable-next-line borso/row-waits-for-itself -- a removal that fails puts the whole list back, so the next one waits for it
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
