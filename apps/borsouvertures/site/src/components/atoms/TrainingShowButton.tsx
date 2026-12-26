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
      className="self-stretch shrink-0 ml-auto min-w-11 min-h-6.5 px-1 text-base font-bold underline underline-offset-4 decoration-2 disabled:invisible"
      disabled={isDisabled}
      onClick={onActivate}
    >
      {label}
    </button>
  );
}
