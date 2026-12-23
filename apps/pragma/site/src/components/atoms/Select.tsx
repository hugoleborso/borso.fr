import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';
import { Icon } from './Icon';
import { inputVariants, type InputVariantProps } from './input.variants';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export interface SelectProps extends InputVariantProps {
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onSelect: (value: string) => void;
  readonly onBlur?: () => void;
  readonly id?: string;
  readonly label?: string;
  readonly className?: string;
}

const FRAME_CLASS =
  'relative flex min-w-0 items-center justify-between gap-1 text-left font-normal tracking-normal ' +
  'normal-case focus-within:border-accent';

// @FollowsBlueprint atom-variant
export function Select({
  value,
  options,
  onSelect,
  onBlur,
  id,
  label,
  size,
  className,
}: SelectProps): JSX.Element {
  const chosenLabel = options.find((option) => option.value === value)?.label ?? '';
  return (
    <span className={composeClassName(inputVariants({ size }), FRAME_CLASS, className)}>
      <span aria-hidden="true" data-chosen-option className="min-w-0 leading-tight break-words">
        {chosenLabel}
      </span>
      <Icon name="chevD" size="sm" className="shrink-0 text-ink-soft" />
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onSelect(event.target.value)}
        onBlur={onBlur}
        className="absolute inset-0 h-full w-full cursor-pointer text-body text-ink opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
