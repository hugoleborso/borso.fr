interface GameProgressBarProps {
  label: string;
  share: number;
}

const FULL_PERCENT = 100;

// @FollowsBlueprint atom-plain
export function GameProgressBar({ label, share }: GameProgressBarProps) {
  const percent = Math.round(share * FULL_PERCENT);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={FULL_PERCENT}
      className="h-(--progress-height) w-full overflow-hidden rounded-progress bg-progress-track"
    >
      <div
        className="h-full origin-left bg-progress-current transition-transform duration-(--motion-press) ease-out-quick"
        style={{ transform: `scaleX(${String(share)})` }}
      />
    </div>
  );
}
