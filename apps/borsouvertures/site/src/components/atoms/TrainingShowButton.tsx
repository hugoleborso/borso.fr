interface TrainingShowButtonProps {
  label: string;
  isDisabled: boolean;
  onActivate: () => void;
}

// @FollowsBlueprint atom-plain
export function TrainingShowButton({ label, isDisabled, onActivate }: TrainingShowButtonProps) {
  return (
    <button
      type="button"
      className="shrink-0 min-h-11 px-1 text-base font-bold text-ink-muted underline underline-offset-4 decoration-2 disabled:invisible"
      disabled={isDisabled}
      onClick={onActivate}
    >
      {label}
    </button>
  );
}
