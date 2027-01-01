import { MAXIMUM_EMAIL_LENGTH } from '@domain/account-limits.core';
import { useForm } from '@borso/shared/form/form';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { usePasswordResetLinkRequest } from '../../lib/queries/auth';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { TextButton } from '../atoms/TextButton';
import { FormField } from '../molecules/FormField';
import {
  PASSWORD_RESET_ERROR_VALUES,
  selectForgottenPasswordErrorKey,
} from './sign-in-errors.core';

const EMAIL_ID = 'password-reset-link-email';

interface PasswordResetLinkFormProps {
  readonly initialEmail: string;
  readonly isLatestAction: boolean;
  readonly onAttempt: () => void;
  readonly onBack: () => void;
}

// @FollowsBlueprint organism-form
export function PasswordResetLinkForm({
  initialEmail,
  isLatestAction,
  onAttempt,
  onBack,
}: PasswordResetLinkFormProps) {
  const { t } = useTranslation();
  const request = usePasswordResetLinkRequest();
  const form = useForm({
    defaultValues: { email: initialEmail },
    onSubmit: ({ value }) => {
      onAttempt();
      request.mutate({ email: value.email.trim() });
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <Show when={!request.isSuccess}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="email">
            {(field) => (
              <FormField
                maximumLength={MAXIMUM_EMAIL_LENGTH}
                id={EMAIL_ID}
                label={t('account.password.email')}
                type="email"
                value={field.state.value}
                onValueChange={field.handleChange}
                onBlur={field.handleBlur}
                autoComplete="email"
                required
              />
            )}
          </form.Field>
          {listPresent(isLatestAction ? request.error : null).map((error) => (
            <ErrorText key="password-reset-link-error">
              {t(selectForgottenPasswordErrorKey(error), PASSWORD_RESET_ERROR_VALUES)}
            </ErrorText>
          ))}
          <Button type="submit" variant="primary" disabled={request.isPending}>
            {t('account.forgotten-password.send')}
          </Button>
        </form>
      </Show>
      <Show when={request.isSuccess}>
        <p role="status" className="m-0 text-[14px]">
          {t('account.forgotten-password.sent')}
        </p>
      </Show>
      <TextButton onClick={onBack}>{t('account.forgotten-password.back')}</TextButton>
    </div>
  );
}
