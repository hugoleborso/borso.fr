import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface HeaderChipProps {
  readonly children: ReactNode;
  readonly label?: string;
  readonly onPress?: () => void;
}

const CHIP_CLASS =
  'text-label flex shrink-0 items-center gap-[5px] rounded-full pr-3 pl-2 font-medium';

// @FollowsBlueprint atom-plain
export function HeaderChip({ children, label, onPress }: HeaderChipProps) {
  if (onPress === undefined)
    return (
      <span className={clsx('bg-chip text-ink border-parchment-edge h-9 border', CHIP_CLASS)}>
        {children}
      </span>
    );
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onPress}
      className={clsx('brass-button face-paper h-11 rounded-full', CHIP_CLASS)}
    >
      {children}
    </button>
  );
}
