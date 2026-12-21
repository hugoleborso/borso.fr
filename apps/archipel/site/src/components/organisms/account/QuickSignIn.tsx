import { Fingerprint } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import {
  useAccountConfig,
  useGoogleSignIn,
  usePasskeySignIn,
} from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { isPasskeySupported } from '@site/lib/account/passkey.adapter';
import { GoogleButton } from './GoogleButton';

interface QuickSignInProps {
  readonly onSignedIn: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function QuickSignIn({ onSignedIn }: QuickSignInProps) {
  const { t } = useTranslation('account');
  const config = useAccountConfig();
  const google = useGoogleSignIn();
  const passkey = usePasskeySignIn();
  const googleClientId = config.data?.googleClientId ?? null;
  const failure = google.error ?? passkey.error;
  const canUsePasskey = isPasskeySupported();

  return (
    <div className="flex flex-col gap-3">
      {googleClientId === null ? null : (
        <GoogleButton
          clientId={googleClientId}
          onCredential={(idToken) => {
            google.mutate(idToken, { onSuccess: onSignedIn });
          }}
        />
      )}
      {canUsePasskey ? (
        <AccountButton
          tone="secondary"
          isBusy={passkey.isPending}
          onClick={() => {
            passkey.mutate(undefined, { onSuccess: onSignedIn });
          }}
        >
          <Fingerprint aria-hidden="true" className="size-5" />
          {t('signIn.passkey')}
        </AccountButton>
      ) : null}
      {failure === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(failure))}</AccountNotice>
      )}
    </div>
  );
}
