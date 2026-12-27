import { useTranslation } from 'react-i18next';
import { MonoNote } from '../components/atoms/MonoNote';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { ConfirmedBibCard } from '../components/organisms/ConfirmedBibCard';
import {
  isRegistrationConfirmed,
  selectRegistrationPath,
} from '../components/organisms/registration-status.core';
import { MissingPlaceNote } from '../components/organisms/MissingPlaceNote';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyRegistration } from '../lib/queries/registration.queries';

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
  const isRegistrationMissing = registration.data !== undefined && myRegistration === null;

  return (
    <Screen>
      <Show when={signedIn.data?.account === null}>
        <SignInPanel place="account" />
      </Show>
      <MissingPlaceNote />
      {listPresent(edition).map((activeEdition) =>
        confirmed.map((current) =>
          listPresent(account).map((signedInAccount) => (
            <ConfirmedBibCard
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
      <Show when={isRegistrationMissing}>
        <MonoNote>{t('confirmation.no-registration')}</MonoNote>
        <ActionLink href={selectRegistrationPath(null)}>{t('payment.go-to-shotgun')}</ActionLink>
      </Show>
    </Screen>
  );
}
