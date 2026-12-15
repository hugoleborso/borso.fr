import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { useGoogleSignIn, useSignInConfiguration, useTestSignIn } from '../../lib/queries/auth';
import { ErrorText } from '../atoms/ErrorText';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PasswordSignInForm } from './PasswordSignInForm';
import { SIGN_IN_ERROR_VALUES, selectSignInErrorKey } from './sign-in-errors.core';
import { TestSignInForm } from './TestSignInForm';

export type SignInPanelPlace = 'account' | 'admin';

const TEXT_KEYS_BY_PLACE = {
  account: {
    eyebrow: 'account.eyebrow',
    title: 'account.title',
    note: null,
    offersPassword: true,
  },
  admin: {
    eyebrow: 'admin.eyebrow',
    title: 'admin.title',
    note: 'admin.organisers-only',
    offersPassword: false,
  },
} as const;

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
  const failure = googleSignIn.error ?? testSignIn.error;

  return (
    <section className="flex flex-col gap-[18px]">
      <span className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
        {t(textKeys.eyebrow)}
      </span>
      <h1 className="m-0 font-display text-[44px] font-black uppercase leading-[0.92] sm:text-[56px]">
        {t(textKeys.title)}
      </h1>
      {listPresent(googleClientId).map((clientId) => (
        <Fragment key={clientId}>
          <GoogleSignInButton
            clientId={clientId}
            onCredential={(credential) => {
              signInWithGoogle({ credential }, { onSuccess: onSignedIn });
            }}
          />
          <Show when={textKeys.offersPassword}>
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
        <PasswordSignInForm onSignedIn={onSignedIn} />
      </Show>
      <Show when={isTestSignInOpen}>
        <TestSignInForm
          isPending={testSignIn.isPending}
          onSubmit={(variables) => {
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
