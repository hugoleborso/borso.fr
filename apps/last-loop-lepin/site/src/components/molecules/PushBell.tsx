import clsx from 'clsx';
import { Icon } from '../atoms/Icon';

type PushBellLook = 'off' | 'on';

const PUSH_BELL_BASE_CLASS =
  'flex min-h-12 w-full items-center justify-center gap-2 border-2 px-4 font-mono text-[13px] font-semibold uppercase tracking-[0.08em] disabled:opacity-70';

const PUSH_BELL_CLASS_BY_LOOK: Readonly<Record<PushBellLook, string>> = {
  off: 'border-paper/60 bg-transparent text-paper',
  on: 'border-paper bg-paper text-forest',
};

interface PushBellProps {
  readonly label: string;
  readonly look: PushBellLook;
  readonly isPressed: boolean;
  readonly isPressable: boolean;
  readonly onPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function PushBell({ label, look, isPressed, isPressable, onPress }: PushBellProps) {
  return (
    <button
      type="button"
      className={clsx(PUSH_BELL_BASE_CLASS, PUSH_BELL_CLASS_BY_LOOK[look])}
      aria-pressed={isPressed}
      disabled={!isPressable}
      onClick={onPress}
    >
      <Icon name="bell" size={18} />
      <span aria-live="polite">{label}</span>
    </button>
  );
}
