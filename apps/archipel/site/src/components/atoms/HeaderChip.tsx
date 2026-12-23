import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface HeaderChipProps {
  readonly children: ReactNode;
  readonly label?: string;
  readonly onPress?: () => void;
}

const CHIP_CLASS =
  'bg-chip border-parchment-edge shadow-chip rounded-panel font-display text-label text-ink flex h-9 shrink-0 items-center gap-[5px] border-[1.5px] pr-2.5 pl-1';

// @FollowsBlueprint atom-plain
export function HeaderChip({ children, label, onPress }: HeaderChipProps) {
  if (onPress === undefined) return <span className={CHIP_CLASS}>{children}</span>;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onPress}
      className={clsx('pressable', CHIP_CLASS)}
    >
      {children}
    </button>
  );
}
