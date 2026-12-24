export interface Swatch<Value extends string> {
  readonly value: Value;
  readonly name: string;
  readonly fill: string;
}

export interface SwatchPickerProps<Value extends string> {
  readonly label: string;
  readonly swatches: readonly Swatch<Value>[];
  readonly selected: Value;
  readonly onSelect: (value: Value) => void;
}

// @FollowsBlueprint atom-plain
export function SwatchPicker<Value extends string>({
  label,
  swatches,
  selected,
  onSelect,
}: SwatchPickerProps<Value>) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-2">
      {swatches.map(({ value, name, fill }) => (
        <button
          key={value}
          type="button"
          aria-label={name}
          aria-pressed={value === selected}
          onClick={() => {
            onSelect(value);
          }}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full aria-pressed:ring-2 aria-pressed:ring-accent"
        >
          <svg viewBox="0 0 10 10" className="size-9" aria-hidden="true" focusable="false">
            <circle cx="5" cy="5" r="5" fill={fill} />
          </svg>
        </button>
      ))}
    </div>
  );
}
