import { useForm } from '@borso/shared/form/form';
import { SIGN_IN_PASSWORD_MAX_LENGTH } from '@domain/sign-in.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { FailureMessage } from '@/components/atoms/FailureMessage';
import { Panel } from '@/components/atoms/Panel';
import {
  selectSignInFailure,
  selectSubmitKey,
  type SignInFailure,
} from '@/lib/account-session.core';
import { FIELD_CLASS } from '@/components/atoms/field-styles';
import { useSignIn } from '@/lib/queries/account.queries';

const PASSWORD_FIELD_ID = 'sign-in-password';

const FAILURE_KEY_BY_FAILURE = {
  'invalid-credentials': 'account.refusal.invalid-credentials',
  'rate-limited': 'account.refusal.rate-limited',
  'auth-not-bootstrapped': 'account.refusal.auth-not-bootstrapped',
  unavailable: 'account.refusal.unavailable',
} as const satisfies Record<SignInFailure, string>;

function focusInView(field: HTMLInputElement | null): void {
  field?.focus({ preventScroll: true });
  field?.scrollIntoView({ block: 'center' });
}

interface SignInScreenProps {
  onClose: () => void;
}

// @FollowsBlueprint organism-form
export function SignInScreen({ onClose }: SignInScreenProps) {
  const { t } = useTranslation();
  const signIn = useSignIn();
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const form = useForm({
    defaultValues: { password: '' },
    onSubmit: async ({ value }) => {
      setFailure(null);
      await signIn
        .mutateAsync({ password: value.password })
        .then(onClose)
        .catch((error: unknown) => {
          setFailure(selectSignInFailure(error));
        });
    },
  });

  return (
    <Panel title={t('account.dialog-title')}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <p className="max-w-[65ch] text-sm text-ink-muted">{t('account.dialog-hint')}</p>
        <label className="flex flex-col gap-1 font-semibold" htmlFor={PASSWORD_FIELD_ID}>
          {t('account.password')}
          <form.Field name="password">
            {(field) => (
              <input
                ref={focusInView}
                id={PASSWORD_FIELD_ID}
                className={FIELD_CLASS}
                type="password"
                autoComplete="current-password"
                required
                maxLength={SIGN_IN_PASSWORD_MAX_LENGTH}
                value={field.state.value}
                onChange={(event) => {
                  field.handleChange(event.target.value);
                }}
              />
            )}
          </form.Field>
        </label>
        {failure === null ? null : <FailureMessage message={t(FAILURE_KEY_BY_FAILURE[failure])} />}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            label={t(selectSubmitKey(signIn.isPending))}
            variant="primary"
            type="submit"
            isDisabled={signIn.isPending}
          />
          <Button label={t('account.close')} onActivate={onClose} />
        </div>
      </form>
    </Panel>
  );
}
