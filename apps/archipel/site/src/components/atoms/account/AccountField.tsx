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
  hint,
  trailing,
}: AccountFieldProps) {
  const hintId = useId();
  const hasHint = hint !== undefined;

  return (
    <div className="flex flex-col gap-1 text-left text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-muted">{label}</span>
        <span className="rounded-card border-oak focus-within:outline-sea flex min-h-12 items-center gap-2 border bg-white/60 px-3 focus-within:outline-2">
          <Icon aria-hidden="true" className="text-muted size-5 shrink-0" />
          <input
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
            name={name}
            type={type}
            autoComplete={autoComplete}
            defaultValue={defaultValue}
            minLength={minLength}
            required
            aria-describedby={hasHint ? hintId : undefined}
          />
          {trailing}
        </span>
      </label>
      {hasHint ? (
        <span id={hintId} className="text-muted text-xs">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
