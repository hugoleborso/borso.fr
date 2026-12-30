import { useForm } from '@tanstack/react-form';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { CenteredScreen } from '../atoms/CenteredScreen';
import { Input } from '../atoms/Input';
import { Notice } from '../atoms/Notice';
import { Tondo } from '../atoms/Tondo';
import { QueryState } from '../molecules/QueryState';
import { ApiError } from '../../lib/api.client';
import { isPasskeySupported } from '../../lib/passkey.adapter';
import {
  RegistrationOptionsError,
  usePasskeySignIn,
  useRegisterPasskey,
} from '../../lib/queries/passkey.queries';
import { useSession } from '../../lib/queries/session.queries';
import {
  type AuthFailure,
  canSubmitBootstrapCode,
  isCancelledPrompt,
  selectAuthErrorKey,
  selectAuthStep,
} from './auth-panel.core';

function readAuthFailure(error: unknown): AuthFailure {
  if (!(error instanceof ApiError)) {
    return isCancelledPrompt(error) ? 'prompt-cancelled' : 'unanswered';
  }
  const request = error instanceof RegistrationOptionsError ? 'registration-options' : 'passkey';
  return { request, status: error.status };
}

interface StepProps {
  readonly onAttempt: () => void;
  readonly onSignedIn: () => void;
  readonly onFailure: (error: unknown) => void;
}

function SignInStep({ onAttempt, onSignedIn, onFailure }: StepProps): JSX.Element {
  const { t } = useTranslation();
  const signIn = usePasskeySignIn();
  return (
    <Button
      variant="primary"
      size="lg"
      className="w-full"
      disabled={signIn.isPending}
      onClick={() => {
        onAttempt();
        signIn.mutate(undefined, { onSuccess: onSignedIn, onError: onFailure });
      }}
    >
      {t('auth.sign-in')}
    </Button>
  );
}

function RegisterStep({ onAttempt, onSignedIn, onFailure }: StepProps): JSX.Element {
  const { t } = useTranslation();
  const register = useRegisterPasskey();
  const form = useForm({
    defaultValues: { code: '' },
    onSubmit: async ({ value }) => {
      onAttempt();
      await register.mutateAsync(value.code.trim()).then(onSignedIn, onFailure);
    },
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <label htmlFor="bootstrap-code" className="text-body-sm font-medium text-ink-soft">
        {t('auth.register.code-label')}
      </label>
      <form.Field name="code">
        {(field) => (
          <Input
            id="bootstrap-code"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => [state.values.code, state.isSubmitting] as const}>
        {([code, isSubmitting]) => (
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!canSubmitBootstrapCode(code, isSubmitting)}
          >
            {t('auth.register.submit')}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}

const STEP_VIEW = { register: RegisterStep, 'sign-in': SignInStep } as const;

// @FollowsBlueprint organism-form
export function AuthPanel(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const [failure, setFailure] = useState<AuthFailure | undefined>(undefined);
  const isSupported = isPasskeySupported();
  const step = selectAuthStep(session, isSupported);
  if (session.data?.signedIn === true) return <Navigate to="/" replace />;

  const Step = step === null ? null : STEP_VIEW[step];
  return (
    <CenteredScreen>
      <div className="w-full max-w-sm flex flex-col gap-4">
        <div className="flex flex-col items-center text-center gap-3 mb-6">
          <h1 className="m-0">
            <Tondo title={t('auth.title')} />
          </h1>
        </div>
        {session.data === undefined ? (
          <QueryState isPending={session.isPending} onRetry={() => void session.refetch()} />
        ) : null}
        {isSupported ? null : <Notice tone="danger">{t('auth.unsupported')}</Notice>}
        {Step === null ? null : (
          <Step
            onAttempt={() => {
              setFailure(undefined);
            }}
            onSignedIn={() => {
              void navigate('/', { replace: true });
            }}
            onFailure={(error) => {
              setFailure(readAuthFailure(error));
            }}
          />
        )}
        {failure === undefined ? null : (
          <Notice tone="danger">{t(selectAuthErrorKey(failure))}</Notice>
        )}
      </div>
    </CenteredScreen>
  );
}
