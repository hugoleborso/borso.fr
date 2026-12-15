interface CheckboxProps {
  readonly id: string;
  readonly isChecked: boolean;
  readonly onCheckedChange: (isChecked: boolean) => void;
}

// @FollowsBlueprint atom-plain
export function Checkbox({ id, isChecked, onCheckedChange }: CheckboxProps) {
  return (
    <input
      id={id}
      type="checkbox"
      className="h-5 w-5 shrink-0 accent-[var(--color-forest)]"
      checked={isChecked}
      onChange={(event) => {
        onCheckedChange(event.target.checked);
      }}
    />
  );
}
