import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { chipVariants } from '../atoms/chip.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { Menu } from './Menu';

export interface FilterMenuOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
}

export interface FilterMenuProps<TValue extends string> {
  readonly options: readonly FilterMenuOption<TValue>[];
  readonly value: TValue;
  readonly onChange: (next: TValue) => void;
}

const TRIGGER_CLASS = composeClassName(
  chipVariants({ tone: 'choice', size: 'md' }),
  'max-w-full whitespace-normal leading-tight text-left',
);

// @FollowsBlueprint molecule-presentational
export function FilterMenu<TValue extends string>({
  options,
  value,
  onChange,
}: FilterMenuProps<TValue>): JSX.Element {
  const { t } = useTranslation();
  const chosenLabel = options.find((option) => option.value === value)?.label ?? '';
  return (
    <Menu
      label={t('common.filterBy', { filter: chosenLabel })}
      placement="bottom start"
      trigger={{
        icon: 'filter',
        text: chosenLabel,
        className: TRIGGER_CLASS,
        textClassName: 'min-w-0 break-words',
      }}
      items={options.map((option) => ({
        label: option.label,
        icon: 'check',
        isIconHidden: option.value !== value,
        tone: 'default',
        onSelect: () => onChange(option.value),
      }))}
    />
  );
}
