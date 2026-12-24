import { clsx } from 'clsx';
import { IconButton } from './IconButton';

interface StepperProps {
  readonly value: string;
  readonly isWord?: boolean;
  readonly decreaseLabel: string;
  readonly increaseLabel: string;
  readonly onDecrease: () => void;
  readonly onIncrease: () => void;
  readonly canDecrease: boolean;
  readonly canIncrease: boolean;
}

// @FollowsBlueprint molecule-presentational
export function Stepper({
  value,
  isWord = false,
  decreaseLabel,
  increaseLabel,
  onDecrease,
  onIncrease,
  canDecrease,
  canIncrease,
}: StepperProps) {
  return (
    <span className="flex items-center gap-1.5">
      <IconButton
        concept="ui.decrease"
        label={decreaseLabel}
        tone="paper"
        iconSize={18}
        onPress={onDecrease}
        isDisabled={!canDecrease}
      />
      <span
        className={clsx('min-w-6 text-center text-lg font-semibold', { 'font-display': !isWord })}
        aria-live="polite"
      >
        {value}
      </span>
      <IconButton
        concept="ui.increase"
        label={increaseLabel}
        tone="paper"
        iconSize={18}
        onPress={onIncrease}
        isDisabled={!canIncrease}
      />
    </span>
  );
}
