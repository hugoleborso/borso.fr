import {
  MAXIMUM_DISPLAY_NAME_LENGTH,
  MAXIMUM_EMAIL_LENGTH,
  TEST_SUBJECT_PREFIX,
} from '@domain/account-limits.core';
import { useForm } from '@borso/shared/form/form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { TestSignInVariables } from '../../lib/queries/auth';
import { Button } from '../atoms/Button';
import { Card, CardBody } from '../atoms/Card';
import { CardHeader } from '../atoms/CardHeader';
import { FormField } from '../molecules/FormField';

const TEST_SIGN_IN_EMAIL_ID = 'test-sign-in-email';
const TEST_SIGN_IN_NAME_ID = 'test-sign-in-name';

const testSignInFormSchema = z.object({
  email: z.email(),
  displayName: z.string().trim().min(1),
});

interface TestSignInFormProps {
  readonly isPending: boolean;
  readonly onSubmit: (variables: TestSignInVariables) => void;
}

// @FollowsBlueprint organism-form
export function TestSignInForm({ isPending, onSubmit }: TestSignInFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { email: '', displayName: '' },
    validators: { onChange: testSignInFormSchema },
    onSubmit: ({ value }) => {
      onSubmit({
        subject: `${TEST_SUBJECT_PREFIX}${value.email.toLowerCase()}`,
        email: value.email,
        displayName: value.displayName.trim(),
      });
    },
  });

  return (
    <Card>
      <CardHeader title={t('account.test-sign-in.title')} />
      <CardBody>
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
                id={TEST_SIGN_IN_EMAIL_ID}
                label={t('account.test-sign-in.email')}
                value={field.state.value}
                onValueChange={field.handleChange}
                onBlur={field.handleBlur}
                autoComplete="email"
                required
              />
            )}
          </form.Field>
          <form.Field name="displayName">
            {(field) => (
              <FormField
                maximumLength={MAXIMUM_DISPLAY_NAME_LENGTH}
                id={TEST_SIGN_IN_NAME_ID}
                label={t('account.test-sign-in.display-name')}
                value={field.state.value}
                onValueChange={field.handleChange}
                onBlur={field.handleBlur}
                autoComplete="name"
                required
              />
            )}
          </form.Field>
          <Button type="submit" variant="primary" disabled={isPending}>
            {t('account.test-sign-in.submit')}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
