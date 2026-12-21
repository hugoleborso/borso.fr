import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mountGoogleSignInButton } from '@borso/shared/account-handling/google-identity';
import { ErrorText } from '../atoms/ErrorText';
import { GoogleLogo } from '../atoms/GoogleLogo';
import { Show } from '../atoms/Show';

interface GoogleSignInButtonProps {
  readonly clientId: string;
  readonly onCredential: (credential: string) => void;
}

// @FollowsBlueprint organism-imperative-bridge
export function GoogleSignInButton({ clientId, onCredential }: GoogleSignInButtonProps) {
  const { t, i18n } = useTranslation();
  const [isUnavailable, setUnavailable] = useState(false);
  const attachButton = useCallback(
    (container: HTMLDivElement) => {
      const abandoned = new AbortController();
      void mountGoogleSignInButton(
        container,
        { clientId, locale: i18n.language, onCredential },
        abandoned.signal,
      ).catch(() => {
        if (abandoned.signal.aborted) return;
        setUnavailable(true);
      });
      return () => {
        abandoned.abort();
      };
    },
    [clientId, i18n.language, onCredential],
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-14 w-full overflow-hidden outline-offset-2 outline-ink focus-within:outline-2">
        <div
          aria-hidden="true"
          className="flex h-full items-center justify-center gap-3 border-2 border-ink bg-white px-4 font-body text-[16px] font-semibold text-ink dark:bg-card"
        >
          <GoogleLogo />
          {t('account.continue-with-google')}
        </div>
        <div
          ref={attachButton}
          className="absolute top-1/2 left-1/2 w-100 -translate-1/2 scale-x-150 scale-y-180 opacity-0"
          data-testid="google-sign-in-button"
        />
      </div>
      <Show when={isUnavailable}>
        <ErrorText>{t('account.google-unavailable')}</ErrorText>
      </Show>
    </div>
  );
}
