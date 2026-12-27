import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { useGoogleSignIn, useSignInConfiguration, useTestSignIn } from '../../lib/queries/auth';
import { ErrorText } from '../atoms/ErrorText';
import { MonoNote } from '../atoms/MonoNote';
import { PageHeading } from '../atoms/PageHeading';
import { Show } from '../atoms/Show';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PasswordAccess } from './PasswordAccess';
import { SIGN_IN_ERROR_VALUES, selectSignInErrorKey } from './sign-in-errors.core';
import { TestSignInForm } from './TestSignInForm';

export type SignInPanelPlace = 'account' | 'admin';

const TEXT_KEYS_BY_PLACE = {
  account: {
    heading: null,
    note: null,
    offersPassword: true,
  },
  admin: {
    heading: { eyebrow: 'admin.eyebrow', title: 'admin.title' },
    note: 'admin.organisers-only',
    offersPassword: false,
  },
} as const;

type SignInAction = 'google' | 'test' | 'password';

interface SignInPanelProps {
  readonly place: SignInPanelPlace;
  readonly onSignedIn?: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function SignInPanel({ place, onSignedIn }: SignInPanelProps) {
  const { t } = useTranslation();
  const textKeys = TEXT_KEYS_BY_PLACE[place];
  const configuration = useSignInConfiguration();
  const googleSignIn = useGoogleSignIn();
  const testSignIn = useTestSignIn();
  const { mutate: signInWithGoogle } = googleSignIn;
  const googleClientId = configuration.data?.googleClientId ?? null;
  const isTestSignInOpen = configuration.data?.testSignIn ?? false;
  const [latestAction, setLatestAction] = useState<SignInAction>('google');
  const failure = { google: googleSignIn.error, test: testSignIn.error, password: null }[
    latestAction
  ];

  return (
    <section aria-label={t('account.password.sign-in')} className="contents">
      {listPresent(textKeys.heading).map((heading) => (
        <PageHeading key="heading" eyebrow={t(heading.eyebrow)} title={t(heading.title)} />
      ))}
      {listPresent(googleClientId).map((clientId) => (
        <Fragment key={clientId}>
          <GoogleSignInButton
            clientId={clientId}
            onCredential={(credential) => {
              setLatestAction('google');
              signInWithGoogle({ credential }, { onSuccess: onSignedIn });
            }}
          />
          <Show when={textKeys.offersPassword}>
            <ShrinkingGap />
            <div
              aria-hidden="true"
              className="flex items-center gap-3 font-mono text-[12px] font-semibold uppercase tracking-[2px] text-ink-3"
            >
              <span className="h-0.5 flex-1 bg-line" />
              {t('account.or')}
              <span className="h-0.5 flex-1 bg-line" />
            </div>
          </Show>
        </Fragment>
      ))}
      <Show when={configuration.isSuccess && googleClientId === null && !isTestSignInOpen}>
        <MonoNote>{t('account.google-not-configured')}</MonoNote>
      </Show>
      <Show when={googleSignIn.isPending || testSignIn.isPending}>
        <MonoNote>{t('account.signing-in')}</MonoNote>
      </Show>
      {listPresent(failure).map((error) => (
        <ErrorText key="sign-in-error">
          {t(selectSignInErrorKey(error), SIGN_IN_ERROR_VALUES)}
        </ErrorText>
      ))}
      <Show when={textKeys.offersPassword}>
        <ShrinkingGap />
        <PasswordAccess
          isLatestAction={latestAction === 'password'}
          onAttempt={() => {
            setLatestAction('password');
          }}
          onSignedIn={onSignedIn}
        />
      </Show>
      <Show when={isTestSignInOpen}>
        <TestSignInForm
          isPending={testSignIn.isPending}
          onSubmit={(variables) => {
            setLatestAction('test');
            testSignIn.mutate(variables, { onSuccess: onSignedIn });
          }}
        />
      </Show>
      {listPresent(textKeys.note).map((noteKey) => (
        <p key={noteKey} className="m-0 font-mono text-[12px] text-ink-3">
          {t(noteKey)}
        </p>
      ))}
    </section>
  );
}
