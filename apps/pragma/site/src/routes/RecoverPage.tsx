/** @Feature auth */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card } from '../components/atoms/Card';
import { FailureSentence } from '../components/molecules/FailureSentence';
import { RecoverPasswordForm } from '../components/organisms/RecoverPasswordForm';
import { useNavigateTo } from '../lib/navigation.hook';
import { useRecoverPassword } from '../lib/queries/auth.queries';
import { DEFAULT_POST_LOGIN_PATH, selectRecoveryRefusalKey } from './login.core';

// @FollowsBlueprint route-detail-page
export function RecoverPage(): JSX.Element {
  const { t } = useTranslation();
  const navigateTo = useNavigateTo();
  const recoverPassword = useRecoverPassword();
  const refusalKey = selectRecoveryRefusalKey(recoverPassword.error);

  return (
    <main className="min-h-dvh flex items-center justify-center bg-paper px-4 py-8">
      <Card className="w-full max-w-[420px] p-6 sm:p-8">
        <h1 className="font-display text-display sm:text-display leading-none text-ink m-0 mb-2">
          {t('auth.recoverTitle')}
        </h1>
        <p className="text-meta text-ink-soft mb-6">{t('auth.recoverIntro')}</p>
        <RecoverPasswordForm
          refusal={
            refusalKey === null ? null : (
              <FailureSentence error={recoverPassword.error}>{t(refusalKey)}</FailureSentence>
            )
          }
          onSubmit={async (values) => {
            await recoverPassword.mutateAsync(values);
            navigateTo(DEFAULT_POST_LOGIN_PATH, { replace: true });
          }}
        />
        <p className="mt-4 text-meta text-ink-soft">
          <Link to="/login" className="underline">
            {t('auth.backToLogin')}
          </Link>
        </p>
      </Card>
    </main>
  );
}
