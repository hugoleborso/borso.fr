import { MAXIMUM_PASSWORD_LENGTH } from '@domain/account.types';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { TableButton } from '@site/components/atoms/TableButton';

const AT_MOST_THE_LIMIT = `.{0,${String(MAXIMUM_PASSWORD_LENGTH)}}`;

interface PasswordFieldProps {
  readonly autoComplete: 'current-password' | 'new-password';
  readonly minLength?: number;
  readonly hint?: string;
}

// @FollowsBlueprint molecule-local-state
export function PasswordField({ autoComplete, minLength, hint }: PasswordFieldProps) {
  const { t } = useTranslation('account');
  const [isShown, setShown] = useState(false);
  const ToggleIcon = isShown ? EyeOff : Eye;

  return (
    <AccountField
      label={t('signIn.password')}
      name="password"
      icon={Lock}
      type={isShown ? 'text' : 'password'}
      autoComplete={autoComplete}
      minLength={minLength}
      pattern={AT_MOST_THE_LIMIT}
      patternReason={t('signUp.passwordLimit', { count: MAXIMUM_PASSWORD_LENGTH })}
      hint={hint}
      trailing={
        <TableButton
          tone="bare"
          size="square"
          label={isShown ? t('signIn.hidePassword') : t('signIn.showPassword')}
          isPressed={isShown}
          onPress={() => {
            setShown(!isShown);
          }}
        >
          <ToggleIcon aria-hidden="true" className="size-[18px]" />
        </TableButton>
      }
    />
  );
}
