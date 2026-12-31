/** @Feature concert-registrations */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { type AnimationEvent, type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type RegisterVariables,
  type UpcomingConcert,
  useRegisterForConcert,
  useRememberedRegistrationCheck,
} from '../../lib/queries/concert-registrations.queries';
import { readStoredRegistration } from '../../lib/registration-token.adapter';
import {
  buildSignUpPayload,
  EMPTY_SIGN_UP,
  selectSignUpStatus,
  type SignUpFormValues,
} from '../../routes/concerts/concert-sign-up.core';
import { formatTicketDate } from '../../routes/concerts/concert-ticket.core';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { useIsOnline } from '../../lib/online-status.hook';
import { CalendarChoiceMenu } from './CalendarChoiceMenu';
import { describeSignUpCard } from './concert-sign-up-card.core';
import { ConcertSignUpSheet } from './ConcertSignUpSheet';
import { ConcertTicket } from './ConcertTicket';
import { OpeningScreen } from './OpeningScreen';
import { RegistrationFollowUpSheet } from './RegistrationFollowUpSheet';
import { isOpeningExit, selectConnectionNote } from './session-gate.core';

export interface ConcertSignUpCardProps {
  readonly concert: UpcomingConcert;
}

const WIDE_BUTTON_CLASS = 'min-h-14 w-full ticket-split:w-auto ticket-split:px-8.5';
const REGISTERED_CLASS =
  'm-0 flex min-h-14 flex-[1.3] items-center justify-center gap-2 rounded-pill bg-good-soft ' +
  'font-semibold text-good ticket-split:flex-none ticket-split:px-8';
const FRIEND_CLASS =
  'min-h-14 flex-1 border border-rule-strong bg-paper font-medium ticket-split:flex-none ticket-split:px-6';
const IS_FOLLOW_UP_ASKED = false;

// @FollowsBlueprint organism-query-owning
export function ConcertSignUpCard({ concert }: ConcertSignUpCardProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const isOnline = useIsOnline();
  const signUp = useRegisterForConcert();
  const isLeaving = useIsSending(signUp.sends, { sessionId: concert.sessionId });
  const [sent, setSent] = useState<RegisterVariables | null>(null);
  const [storedRegistration] = useState(() => readStoredRegistration(concert.sessionId));
  const rememberedCheck = useRememberedRegistrationCheck(concert.sessionId, storedRegistration);
  const [hasSignedUpHere, setHasSignedUpHere] = useState(false);
  const [isSignUpRequested, setIsSignUpRequested] = useState(false);
  const [draft, setDraft] = useState<SignUpFormValues>(EMPTY_SIGN_UP);
  const [hasOpened, setHasOpened] = useState(false);
  const [hasLeft, setHasLeft] = useState(false);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
  const view = describeSignUpCard({
    status: selectSignUpStatus({
      isLeaving,
      error: signUp.error,
      data: signUp.data,
    }),
    error: signUp.error,
    hasOpened,
    hasLeft,
    storedRegistration,
    isStoredStanding: rememberedCheck.data?.isStanding,
    hasSignedUpHere,
    isSignUpRequested,
    isFollowUpOpen,
  });
  const sheetTitle = t('concerts.signUpSheetTitle', {
    venue: concert.venue ?? t('concerts.venueUnknown'),
    date: formatTicketDate(concert.date, i18n.language).shortDate,
  });

  const send = (variables: RegisterVariables): void => {
    setHasOpened(false);
    setHasLeft(false);
    setSent(variables);
    signUp.mutate(variables, {
      onSuccess: () => {
        setHasSignedUpHere(true);
        setIsFollowUpOpen(IS_FOLLOW_UP_ASKED);
      },
    });
  };

  const openSignUp = (): void => {
    signUp.reset();
    setDraft(EMPTY_SIGN_UP);
    setIsSignUpRequested(true);
  };

  const submit = (values: SignUpFormValues): void => {
    setDraft(values);
    setIsSignUpRequested(false);
    send({ sessionId: concert.sessionId, ...buildSignUpPayload(values) });
  };

  const closeSignUp = (): void => {
    setIsSignUpRequested(false);
    signUp.reset();
  };

  const retry = (): void => {
    if (sent !== null) send(sent);
  };

  const calendarMenu = <CalendarChoiceMenu concert={concert} />;

  const actions = view.isRegistered ? (
    <>
      <p className={REGISTERED_CLASS} role="status">
        <Icon name="check" size="md" />
        {t('concerts.registered')}
      </p>
      <Button
        icon="userPlus"
        variant="quiet"
        size="lg"
        className={FRIEND_CLASS}
        aria-label={t('concerts.signUpFriendLabel')}
        onClick={openSignUp}
      >
        {t('concerts.signUpFriend')}
      </Button>
      {calendarMenu}
    </>
  ) : (
    <>
      <Button
        icon="check"
        variant="primary"
        size="lg"
        className={WIDE_BUTTON_CLASS}
        onClick={openSignUp}
      >
        {t('concerts.signUp')}
      </Button>
      {calendarMenu}
    </>
  );

  return (
    <>
      <ConcertTicket concert={concert} actions={actions} />
      {view.isSheetShown ? (
        <ConcertSignUpSheet
          sessionId={concert.sessionId}
          title={sheetTitle}
          initialValues={draft}
          emailErrorKey={view.emailErrorKey}
          formErrorKey={view.formErrorKey}
          error={signUp.error}
          onSubmit={submit}
          onClose={closeSignUp}
        />
      ) : null}
      {view.overlay === null ? null : (
        <OpeningScreen
          phase={view.overlay}
          error={signUp.error}
          connectionNote={selectConnectionNote(isOnline)}
          onRetry={retry}
          onAnimationStart={() => setHasOpened(true)}
          onAnimationEnd={(event: AnimationEvent<HTMLDivElement>) =>
            setHasLeft(isOpeningExit(event.animationName))
          }
        />
      )}
      {view.isFollowUpShown && signUp.data !== undefined && sent !== null ? (
        <RegistrationFollowUpSheet
          registration={signUp.data}
          firstName={sent.firstName}
          onDone={() => setIsFollowUpOpen(false)}
        />
      ) : null}
    </>
  );
}
