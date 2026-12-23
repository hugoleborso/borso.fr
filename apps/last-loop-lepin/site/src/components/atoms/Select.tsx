const SELECT_CLASS =
  'min-h-11 min-w-0 px-2.5 py-1.5 border-2 border-ink bg-bg-elev font-mono text-[13px] font-semibold text-ink';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface SelectProps {
  readonly id: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onSelect: (value: string) => void;
}

// @FollowsBlueprint atom-plain
export function Select({ id, value, options, onSelect }: SelectProps) {
  return (
    <select
      id={id}
      className={SELECT_CLASS}
      value={value}
      onChange={(event) => {
        onSelect(event.target.value);
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
