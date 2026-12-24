import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { TextField } from '../atoms/TextField';

interface PasswordFieldProps {
  readonly name: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly autoComplete: 'new-password' | 'current-password';
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
}

// @FollowsBlueprint molecule-local-state
export function PasswordField({
  name,
  value,
  onValueChange,
  autoComplete,
  hint,
  error,
}: PasswordFieldProps) {
  const { t } = useTranslation();
  const [isShown, setIsShown] = useState(false);
  const toggleLabel = isShown ? t('password.hide') : t('password.show');

  return (
    <TextField
      label={t('password.label')}
      name={name}
      type={isShown ? 'text' : 'password'}
      value={value}
      onValueChange={onValueChange}
      autoComplete={autoComplete}
      autoCapitalize="none"
      spellCheck={false}
      hint={hint}
      error={error}
      trailing={
        <Button
          variant="bare"
          size="icon"
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => {
            setIsShown(!isShown);
          }}
        >
          <Icon className="size-5.5" name={isShown ? 'hide' : 'show'} />
        </Button>
      }
    />
  );
}
