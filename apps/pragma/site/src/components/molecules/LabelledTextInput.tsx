/** @Feature bars */

import type { JSX } from 'react';
import { Input, type InputProps } from '../atoms/Input';

export interface LabelledTextInputProps extends Omit<InputProps, 'onChange' | 'value'> {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function LabelledTextInput({
  id,
  label,
  onChange,
  ...input
}: LabelledTextInputProps): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 low-phone:gap-0.5">
      <label className="text-label tracking-wider uppercase text-ink-soft font-medium" htmlFor={id}>
        {label}
      </label>
      <Input
        id={id}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        {...input}
      />
    </div>
  );
}
