import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountField } from '@site/components/atoms/account/AccountField';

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
      hint={hint}
      trailing={
        <button
          type="button"
          className="text-muted -mr-2 flex size-11 items-center justify-center"
          aria-label={isShown ? t('signIn.hidePassword') : t('signIn.showPassword')}
          aria-pressed={isShown}
          onClick={() => {
            setShown(!isShown);
          }}
        >
          <ToggleIcon aria-hidden="true" className="size-5" />
        </button>
      }
    />
  );
}
