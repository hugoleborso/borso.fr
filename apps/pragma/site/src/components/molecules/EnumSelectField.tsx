/** @Feature songs */

import type { JSX } from 'react';
import { Select } from '../atoms/Select';

export interface EnumSelectFieldProps<Value extends string> {
  readonly id: string;
  readonly label: string;
  readonly labelClassName: string;
  readonly value: Value;
  readonly options: readonly Value[];
  readonly labelOf: (option: Value) => string;
  readonly onChange: (value: Value) => void;
  readonly onBlur: () => void;
}

// @FollowsBlueprint molecule-presentational
export function EnumSelectField<Value extends string>({
  id,
  label,
  labelClassName,
  value,
  options,
  labelOf,
  onChange,
  onBlur,
}: EnumSelectFieldProps<Value>): JSX.Element {
  return (
    <>
      <label className={labelClassName} htmlFor={id}>
        {label}
      </label>
      <Select
        id={id}
        value={value}
        options={options.map((option) => ({ value: option, label: labelOf(option) }))}
        onSelect={(picked) => {
          const chosen = options.find((option) => option === picked);
          if (chosen !== undefined) onChange(chosen);
        }}
        onBlur={onBlur}
      />
    </>
  );
}
