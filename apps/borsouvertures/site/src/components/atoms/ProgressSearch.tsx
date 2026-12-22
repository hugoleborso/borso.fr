interface ProgressSearchProps {
  label: string;
  value: string;
  onSearch: (search: string) => void;
}

// @FollowsBlueprint atom-plain
export function ProgressSearch({ label, value, onSearch }: ProgressSearchProps) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onSearch(event.target.value)}
      className="w-full min-h-12 px-3 py-2 rounded-control border-(length:--border-button) border-button-edge bg-field text-base text-ink placeholder:text-ink-muted"
    />
  );
}
