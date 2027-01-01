/** @Feature bars */

import { BAR_CONTACT_EMAIL_MAX_LENGTH } from '@domain/bar-profile.core';
import type { JSX, KeyboardEvent } from 'react';
import { readEmailRefusal } from '../../lib/email-validity.adapter';
import { AutoGrowTextarea } from '../atoms/AutoGrowTextarea';
import { LabelledField } from '../atoms/LabelledField';

export interface WrappingEmailFieldProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
}

const WHITESPACE = /\s+/g;

function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>): void {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
}

// @FollowsBlueprint molecule-presentational
export function WrappingEmailField({
  id,
  label,
  value,
  onChange,
  onBlur,
}: WrappingEmailFieldProps): JSX.Element {
  return (
    <LabelledField id={id} label={label}>
      <AutoGrowTextarea
        id={id}
        rows={1}
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={BAR_CONTACT_EMAIL_MAX_LENGTH}
        value={value}
        onChange={(event) => {
          const address = event.target.value.replace(WHITESPACE, '');
          event.target.setCustomValidity(readEmailRefusal(address));
          onChange(address);
        }}
        onKeyDown={submitOnEnter}
        onBlur={onBlur}
        className="max-h-17 min-h-11"
      />
    </LabelledField>
  );
}
