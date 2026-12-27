import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { useSignedInAccount } from '../../lib/queries/auth';
import { useCurrentEdition } from '../../lib/queries/editions';
import { useMyRegistration } from '../../lib/queries/registration.queries';
import { ErrorText } from '../atoms/ErrorText';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { selectFailedReadKey } from './registration-status.core';

// @FollowsBlueprint organism-query-owning
export function MissingPlaceNote() {
  const { t } = useTranslation();
  const signedIn = useSignedInAccount();
  const currentEdition = useCurrentEdition();
  const account = signedIn.data?.account ?? null;
  const registration = useMyRegistration(
    currentEdition.data?.edition?.slug ?? '',
    account !== null,
  );
  const isSignedOut = signedIn.data?.account === null;
  const failedReadKey = selectFailedReadKey(isSignedOut, [signedIn, currentEdition, registration]);
  return (
    <>
      <Show when={account !== null && currentEdition.data?.edition === null}>
        <MonoNote>{t('shotgun.no-edition')}</MonoNote>
      </Show>
      {listPresent(failedReadKey).map((key) => (
        <ErrorText key={key}>{t(key)}</ErrorText>
      ))}
    </>
  );
}
