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
    <span className="flex items-center gap-1.5">
      <IconButton
        concept="ui.decrease"
        label={decreaseLabel}
        tone="paper"
        iconSize={18}
        onPress={onDecrease}
        isDisabled={!canDecrease}
      />
      <span className="font-display min-w-6 text-center text-lg font-semibold" aria-live="polite">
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
