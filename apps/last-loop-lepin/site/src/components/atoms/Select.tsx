import clsx from 'clsx';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { Icon } from './Icon';

const CHEVRON_SIZE_PX = 16;

const LABEL_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'font-mono text-[13px] leading-tight',
  long: 'font-display text-[13px] leading-tight',
};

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
  const label = options.find((option) => option.value === value)?.label ?? '';
  return (
    <span className="relative flex min-h-11 min-w-0 items-center justify-between gap-1 border-2 border-ink bg-bg-elev px-2.5 py-1 short:py-0 font-semibold text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
      <span
        aria-hidden="true"
        className={clsx('min-w-0 break-words', LABEL_CLASS_BY_SIZE[selectNameSize(label)])}
      >
        {label}
      </span>
      <span className="shrink-0 rotate-90">
        <Icon name="chevron-right" size={CHEVRON_SIZE_PX} />
      </span>
      <select
        id={id}
        className="absolute -inset-0.5 cursor-pointer text-[16px] text-ink opacity-0"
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
    </span>
  );
}
