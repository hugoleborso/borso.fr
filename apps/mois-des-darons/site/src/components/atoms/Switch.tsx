import { clsx } from 'clsx';

interface SwitchProps {
  readonly label: string;
  readonly isOn: boolean;
  readonly isDisabled: boolean;
  readonly onChange: (isOn: boolean) => void;
}

// @FollowsBlueprint atom-plain
export function Switch({ label, isOn, isDisabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      disabled={isDisabled}
      onClick={() => {
        onChange(!isOn);
      }}
      className="mr-2 grid min-h-12 place-items-center disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={clsx(
          'flex h-8 w-14 items-center border-3 border-ink p-0.5 transition-colors',
          isOn ? 'bg-brick' : 'bg-sunk',
        )}
      >
        <span
          className={clsx(
            'size-5.5 transition-transform duration-150',
            isOn ? 'translate-x-6 bg-paper' : 'bg-ink',
          )}
        />
      </span>
    </button>
  );
}
