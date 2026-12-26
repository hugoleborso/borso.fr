import { clsx } from 'clsx';
import { Icon } from '../atoms/Icon';

interface CheckboxFieldProps {
  readonly label: string;
  readonly isChecked: boolean;
  readonly onChange: (isChecked: boolean) => void;
  readonly isDisabled?: boolean;
}

const MARK_WIDTH = 3.5;

// @FollowsBlueprint molecule-field
export function CheckboxField({
  label,
  isChecked,
  onChange,
  isDisabled = false,
}: CheckboxFieldProps) {
  return (
    <label className="flex min-h-12 cursor-pointer sideways:min-h-11 items-center gap-3 text-base font-bold has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={isChecked}
        disabled={isDisabled}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      <span
        className={clsx(
          'grid size-7 shrink-0 place-items-center border-3 border-ink text-paper outline-offset-2 outline-ink peer-focus-visible:outline-3',
          isChecked ? 'bg-ink' : 'bg-sunk',
        )}
      >
        {isChecked ? <Icon name="done" className="size-5" strokeWidth={MARK_WIDTH} /> : null}
      </span>
      {label}
    </label>
  );
}
