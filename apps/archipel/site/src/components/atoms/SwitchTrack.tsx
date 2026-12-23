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
      className="pressable focus-ring rounded-full flex h-11 w-14 shrink-0 items-center justify-center"
    >
      <span
        className={clsx(
          'rounded-full relative h-[30px] w-[50px] border-[1.5px] transition-colors',
          isOn ? 'bg-yes border-yes-edge' : 'bg-track shadow-track border-parchment-edge',
        )}
      >
        <span
          className={clsx(
            'shadow-card absolute top-[2px] size-[23px] rounded-full bg-white transition-all',
            isOn ? 'left-[22px]' : 'left-[2px]',
          )}
        />
      </span>
    </button>
  );
}
