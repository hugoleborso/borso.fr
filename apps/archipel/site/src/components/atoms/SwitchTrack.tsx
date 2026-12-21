import { clsx } from 'clsx';
interface SwitchTrackProps {
  readonly isOn: boolean;
  readonly label: string;
  readonly onToggle: () => void;
}

// @FollowsBlueprint atom-plain
export function SwitchTrack({ isOn, label, onToggle }: SwitchTrackProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      onClick={onToggle}
      className={clsx(
        'relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors',
        isOn ? 'bg-yes border-yes-edge' : 'bg-parchment-light border-parchment-edge/60',
      )}
    >
      <span
        className={clsx(
          'bg-parchment-light shadow-card absolute top-0.5 h-6 w-6 rounded-full transition-all',
          isOn ? 'left-6' : 'left-0.5',
        )}
      />
    </button>
  );
}
