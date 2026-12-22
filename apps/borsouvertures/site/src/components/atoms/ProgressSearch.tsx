import { FIELD_CLASS } from './field-styles';

interface ProgressSearchProps {
  label: string;
  value: string;
  onSearch: (search: string) => void;
}

const SEARCH_CLASS = FIELD_CLASS + ' scheme-light';

// @FollowsBlueprint atom-plain
export function ProgressSearch({ label, value, onSearch }: ProgressSearchProps) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onSearch(event.target.value)}
      className={SEARCH_CLASS}
    />
  );
}
