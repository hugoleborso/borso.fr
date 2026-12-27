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
    return <span className={clsx('on-panel bg-panel h-9', CHIP_CLASS)}>{children}</span>;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onPress}
      className={clsx('raised-button face-quiet h-11 rounded-full', CHIP_CLASS)}
    >
      {children}
    </button>
  );
}
