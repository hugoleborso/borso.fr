import { MAXIMUM_EMAIL_LENGTH } from '@domain/account.types';
import { clsx } from 'clsx';
import type { LucideIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';

interface AccountFieldProps {
  readonly label: string;
  readonly name: string;
  readonly icon: LucideIcon;
  readonly type?: 'email' | 'text' | 'password';
  readonly autoComplete: string;
  readonly defaultValue?: string;
  readonly minLength?: number;
  readonly pattern?: string;
  readonly patternReason?: string;
  readonly hint?: string;
  readonly trailing?: ReactNode;
}

// @FollowsBlueprint atom-plain
export function AccountField({
  label,
  name,
  icon: Icon,
  type = 'text',
  autoComplete,
  defaultValue,
  minLength,
  pattern,
  patternReason,
  hint,
  trailing,
}: AccountFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const hasHint = hint !== undefined;

  return (
    <div className="flex flex-col gap-1 short:relative short:gap-0 text-left">
      <label htmlFor={inputId} className="text-ink-soft text-label short:leading-4">
        {label}
      </label>
      <span
        className={clsx(
          'field-well focus-within:outline-sea flex h-[50px] with-offer:short:h-11 items-center gap-2 pl-4 focus-within:outline-2',
          trailing === undefined ? 'pr-4' : 'pr-0.5',
        )}
      >
        <Icon aria-hidden="true" className="text-ink size-5 shrink-0" />
        <input
          id={inputId}
          className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
          name={name}
          type={type}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          minLength={minLength}
          maxLength={type === 'email' ? MAXIMUM_EMAIL_LENGTH : undefined}
          pattern={pattern}
          title={patternReason}
          required
          aria-describedby={hasHint ? hintId : undefined}
        />
        {trailing}
      </span>
      {hasHint ? (
        <span
          id={hintId}
          className="text-ink-soft text-caption short:absolute short:top-0 short:right-0 short:leading-4"
        >
          {hint}
        </span>
      ) : null}
    </div>
  );
}
