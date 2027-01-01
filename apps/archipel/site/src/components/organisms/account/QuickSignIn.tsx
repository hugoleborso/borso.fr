import { Fingerprint } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import {
  useAccountConfig,
  useGoogleSignIn,
  usePasskeySignIn,
} from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { isPasskeySupported } from '@site/lib/account/passkey.adapter';
import { describeQuickSignIn } from './account-view.core';
import { GoogleButton } from './GoogleButton';

interface QuickSignInProps {
  readonly isLatestTried: boolean;
  readonly onTry: () => void;
  readonly onSignedIn: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function QuickSignIn({ isLatestTried, onTry, onSignedIn }: QuickSignInProps) {
  const { t } = useTranslation('account');
  const config = useAccountConfig();
  const google = useGoogleSignIn();
  const passkey = usePasskeySignIn();
  const googleClientId = config.data?.googleClientId ?? null;
  const { failure, isLoadFailureTold } = describeQuickSignIn({ isLatestTried, google, passkey });
  const canUsePasskey = isPasskeySupported();

  return (
    <div className="mt-0.5 mb-1 short:my-0 flex flex-col gap-[9px] with-offer:short:gap-[3px]">
      {googleClientId === null ? null : (
        <GoogleButton
          clientId={googleClientId}
          isNoticeShown={isLoadFailureTold}
          onCredential={(idToken) => {
            onTry();
            passkey.reset();
            google.mutate({ idToken }, { onSuccess: onSignedIn });
          }}
        />
      )}
      {canUsePasskey ? (
        <TableButton
          tone="paper"
          size="quick"
          isBusy={passkey.isPending}
          onPress={() => {
            onTry();
            google.reset();
            passkey.mutate(undefined, { onSuccess: onSignedIn });
          }}
        >
          <Fingerprint aria-hidden="true" className="size-5" />
          {t('signIn.passkey')}
        </TableButton>
      ) : null}
      {failure === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(failure))}</AccountNotice>
      )}
    </div>
  );
}
