/** @Feature account */

import { useTranslation } from 'react-i18next';
import { useSignOut } from '../../lib/queries/account.queries';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { AlertsToggle } from './AlertsToggle';

interface MeSettingsProps {
  readonly canBeAlerted: boolean;
  readonly onOpenAssistant: () => void;
  readonly onSignedOut: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function MeSettings({ canBeAlerted, onOpenAssistant, onSignedOut }: MeSettingsProps) {
  const { t } = useTranslation();
  const signOut = useSignOut(onSignedOut);
  const failure = signOut.error;
  return (
    <>
      {canBeAlerted ? (
        <ul>
          <AlertsToggle />
        </ul>
      ) : null}
      <ul className="lg:hidden">
        <ListRow
          leading={<Icon name="assistant" className="size-7 shrink-0" />}
          title={t('screen.assistant')}
          end={<Icon name="open" />}
          onOpen={onOpenAssistant}
        />
      </ul>
      <ul>
        <ListRow
          leading={<Icon name="sign-out" className="size-7 shrink-0" />}
          title={t('me.sign-out')}
          detail={failure === null ? undefined : <FailureNote failure={failure} />}
          onOpen={() => {
            if (!signOut.isPending) signOut.mutate();
          }}
        />
      </ul>
    </>
  );
}
