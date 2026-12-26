import { Icon } from './Icon';

interface SelectBoxOption {
  readonly value: string;
  readonly label: string;
}

interface SelectBoxProps {
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectBoxOption[];
  readonly onPick: (value: string) => void;
}

// @FollowsBlueprint atom-plain
export function SelectBox({ label, value, options, onPick }: SelectBoxProps) {
  return (
    <span className="relative flex min-w-0 flex-1">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => {
          onPick(event.target.value);
        }}
        className="h-11 w-full min-w-0 cursor-pointer appearance-none border-b-2 border-ink bg-sunk pr-9 pl-3 text-base font-medium text-ellipsis hover:bg-line"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon
        name="open"
        className="pointer-events-none absolute top-3 right-2.5 size-5 rotate-90"
        strokeWidth={2.5}
      />
    </span>
  );
}
