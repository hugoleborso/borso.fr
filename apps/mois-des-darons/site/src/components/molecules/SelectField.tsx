import { FieldRow } from '../atoms/FieldRow';
import { SelectBox } from '../atoms/SelectBox';

interface SelectFieldOption<TPick> {
  readonly value: string;
  readonly label: string;
  readonly patch: TPick;
}

interface SelectFieldProps<TPick> {
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectFieldOption<TPick>[];
  readonly onPick: (patch: TPick) => void;
}

// @FollowsBlueprint molecule-presentational
export function SelectField<TPick>({ label, value, options, onPick }: SelectFieldProps<TPick>) {
  return (
    <FieldRow label={label}>
      <SelectBox
        label={label}
        value={value}
        options={options}
        onPick={(picked) => {
          const option = options.find((candidate) => candidate.value === picked);
          if (option !== undefined) onPick(option.patch);
        }}
      />
    </FieldRow>
  );
}
