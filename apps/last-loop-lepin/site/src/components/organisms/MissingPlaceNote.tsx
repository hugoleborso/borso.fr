import { useTranslation } from 'react-i18next';
import { useSignedInAccount } from '../../lib/queries/auth';
import { useCurrentEdition } from '../../lib/queries/editions';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';

// @FollowsBlueprint organism-query-owning
export function MissingPlaceNote() {
  const { t } = useTranslation();
  const signedIn = useSignedInAccount();
  const currentEdition = useCurrentEdition();
  const account = signedIn.data?.account ?? null;
  return (
    <Show when={account !== null && currentEdition.data?.edition === null}>
      <MonoNote>{t('shotgun.no-edition')}</MonoNote>
    </Show>
  );
}
