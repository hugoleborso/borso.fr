/** @Feature auth */

import type { ParseKeys } from 'i18next';
import type { JSX, ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../components/atoms/Button';
import { Card } from '../components/atoms/Card';
import { FailureSentence } from '../components/molecules/FailureSentence';
import { SignInForm } from '../components/organisms/SignInForm';
import { selectUnkeptFailureKey } from '../lib/needs-network.utils';
import { useNavigateTo } from '../lib/navigation.hook';
import { isPasskeySupported } from '../lib/passkey.adapter';
import { useLogin, usePasskeyLogin } from '../lib/queries/auth.queries';
import { selectPostLoginPath, selectSignInRefusalKey, UNKNOWN_LOGIN_ERROR_KEY } from './login.core';

// @FollowsBlueprint route-detail-page
export function LoginPage(): JSX.Element {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const location = useLocation();
  const login = useLogin();
  const passkeyLogin = usePasskeyLogin();
  const [refusal, setRefusal] = useState<ReactNode>(null);
  const hasPasskeySupport = isPasskeySupported();

  const showRefusal = (error: unknown, refusalKey: ParseKeys): void => {
    setRefusal(
      <FailureSentence error={error}>
        {t(selectUnkeptFailureKey(error, refusalKey))}
      </FailureSentence>,
    );
  };

  return (
    <main className="min-h-(--screen-height) flex items-center justify-center bg-paper px-4 pt-[calc(2rem+var(--top-inset))] pb-8">
      <Card className="w-full max-w-[420px] p-6 sm:p-8">
        <h1 className="font-display text-display sm:text-display leading-none tracking-[-0.015em] text-ink m-0 mb-1">
          {t('appName')}
        </h1>
        <p className="text-label tracking-[0.18em] uppercase text-ink-soft mb-6">
          {t('appWordmark')}
        </p>
        <SignInForm
          refusal={refusal}
          onSubmit={async (values) => {
            setRefusal(null);
            try {
              await login.mutateAsync(values);
              navigateTo(selectPostLoginPath(location.state), { replace: true });
            } catch (error) {
              showRefusal(error, selectSignInRefusalKey(error) ?? UNKNOWN_LOGIN_ERROR_KEY);
            }
          }}
        />
        {hasPasskeySupport ? (
          <Button
            icon="fingerprint"
            type="button"
            variant="quiet"
            className="mt-3 w-full"
            disabled={passkeyLogin.isPending}
            onClick={() => {
              setRefusal(null);
              passkeyLogin.mutate(undefined, {
                onSuccess: () => {
                  navigateTo(selectPostLoginPath(location.state), { replace: true });
                },
                onError: (error) => showRefusal(error, 'auth.passkeyFailed'),
              });
            }}
          >
            {t('auth.passkeyLogin')}
          </Button>
        ) : null}
        <p className="mt-4 text-meta text-ink-soft">
          <Link to="/recover" className="underline">
            {t('auth.recoverLink')}
          </Link>
        </p>
      </Card>
    </main>
  );
}
