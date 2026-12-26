import { clsx } from 'clsx';

interface FilterChipProps {
  readonly name: string;
  readonly shownName: string;
  readonly isKept: boolean;
  readonly isDisabled?: boolean;
  readonly onToggle: () => void;
}

// @FollowsBlueprint atom-plain
export function FilterChip({
  name,
  shownName,
  isKept,
  isDisabled = false,
  onToggle,
}: FilterChipProps) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={isKept}
      disabled={isDisabled}
      onClick={onToggle}
      className={clsx(
        'min-h-11 w-full px-3 text-balance text-[0.9375rem] leading-tight font-bold wrap-anywhere transition-colors focus-visible:-outline-offset-3 disabled:opacity-50',
        isKept ? 'bg-ink text-paper' : 'bg-sunk text-ink-soft hover:bg-line hover:text-ink',
      )}
    >
      {shownName}
    </button>
  );
}
