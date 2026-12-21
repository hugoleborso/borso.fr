import { IconButton } from './IconButton';

interface StepperProps {
  readonly value: string;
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
  decreaseLabel,
  increaseLabel,
  onDecrease,
  onIncrease,
  canDecrease,
  canIncrease,
}: StepperProps) {
  return (
    <span className="flex items-center gap-2">
      <IconButton
        concept="ui.decrease"
        label={decreaseLabel}
        onPress={onDecrease}
        isDisabled={!canDecrease}
      />
      <span className="min-w-10 text-center text-lg" aria-live="polite">
        {value}
      </span>
      <IconButton
        concept="ui.increase"
        label={increaseLabel}
        onPress={onIncrease}
        isDisabled={!canIncrease}
      />
    </span>
  );
}
