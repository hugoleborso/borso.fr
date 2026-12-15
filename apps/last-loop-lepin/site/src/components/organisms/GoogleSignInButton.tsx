import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mountGoogleSignInButton } from '../../lib/google-identity.adapter';
import { ErrorText } from '../atoms/ErrorText';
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
      <div className="flex h-14 w-full items-center justify-center overflow-hidden border-2 border-ink bg-white">
        <div
          ref={attachButton}
          className="flex w-full justify-center"
          data-testid="google-sign-in-button"
        />
      </div>
      <Show when={isUnavailable}>
        <ErrorText>{t('account.google-unavailable')}</ErrorText>
      </Show>
    </div>
  );
}
