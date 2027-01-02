import { useForm } from '@tanstack/react-form';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { isCompleteJoinCode, JOIN_CODE_LENGTH, normalizeJoinCode } from '@domain/join-code.core';
import { buildGameSearch } from '@site/lib/game-address.core';
import { Button } from '../atoms/Button';
import { Glyph } from '../atoms/Glyph';
import { TextInput } from '../atoms/TextInput';

export interface JoinGameFormProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-form
export function JoinGameForm({ children }: JoinGameFormProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const joinForm = useForm({
    defaultValues: { code: '' },
    onSubmit: ({ value }) => {
      const isJoinable = isCompleteJoinCode(value.code);
      if (isJoinable) void navigate(buildGameSearch(value.code, null));
    },
  });

  return (
    <form
      className="m-0 flex gap-2 sideways:min-w-0 sideways:flex-1"
      onSubmit={(event) => {
        event.preventDefault();
        void joinForm.handleSubmit();
      }}
    >
      <joinForm.Field name="code">
        {(field) => (
          <label className="flex min-w-0 flex-1">
            <span className="sr-only">{t('home.joinCode')}</span>
            <TextInput
              value={field.state.value}
              maxLength={JOIN_CODE_LENGTH}
              autoCapitalize="characters"
              placeholder={t('home.joinPlaceholder')}
              onChange={(event) => {
                field.handleChange(normalizeJoinCode(event.target.value));
              }}
              className="flex-1 text-center tracking-[0.3em] uppercase"
            />
          </label>
        )}
      </joinForm.Field>
      {children}
      <joinForm.Subscribe selector={(state) => isCompleteJoinCode(state.values.code)}>
        {(canJoin) => (
          <Button type="submit" variant="outline" aria-label={t('home.join')} disabled={!canJoin}>
            <Glyph name="arrow" strokeWidth={2.2} />
          </Button>
        )}
      </joinForm.Subscribe>
    </form>
  );
}
