import { mountGoogleSignInButton } from '@borso/shared/account-handling/google-identity';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { isGoogleFailureShown } from './account-view.core';

interface GoogleButtonProps {
  readonly clientId: string;
  readonly isNoticeShown: boolean;
  readonly onCredential: (credential: string) => void;
}

const NARROWEST_BUTTON_PIXELS = 200;

// @FollowsBlueprint organism-imperative-bridge
export function GoogleButton({ clientId, isNoticeShown, onCredential }: GoogleButtonProps) {
  const { t, i18n } = useTranslation('account');
  const [hasFailedToLoad, setFailedToLoad] = useState(false);
  const attachButton = useCallback(
    (container: HTMLDivElement) => {
      const abandoned = new AbortController();
      void mountGoogleSignInButton(
        container,
        {
          clientId,
          locale: i18n.language,
          onCredential,
          scriptLanguage: i18n.language,
          shape: 'pill',
          logoAlignment: 'center',
          width: Math.max(container.clientWidth, NARROWEST_BUTTON_PIXELS),
        },
        abandoned.signal,
      ).catch(() => {
        if (abandoned.signal.aborted) return;
        setFailedToLoad(true);
      });
      return () => {
        abandoned.abort();
      };
    },
    [clientId, i18n.language, onCredential],
  );

  const isFailureShown = isGoogleFailureShown(hasFailedToLoad, isNoticeShown);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={attachButton}
        className="flex min-h-10 w-full items-center justify-center"
        aria-label={t('signIn.google')}
        data-testid="google-sign-in-button"
      />
      {isFailureShown ? (
        <AccountNotice tone="refusal">{t('signIn.googleUnavailable')}</AccountNotice>
      ) : null}
    </div>
  );
}
