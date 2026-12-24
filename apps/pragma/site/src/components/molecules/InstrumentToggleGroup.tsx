import type { InstrumentIcon } from '@domain/instrument.core';
import type { JSX } from 'react';
import { type Key, ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { chipVariants } from '../atoms/chip.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { INSTRUMENT_ICON_GLYPH, selectInstrumentIdsNamedInWords } from './lineup-slots.core';

export interface InstrumentToggleOption {
  readonly id: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
}

export interface InstrumentToggleGroupProps {
  readonly label: string;
  readonly instruments: readonly InstrumentToggleOption[];
  readonly everyoneLabel?: string;
  readonly selectedIds: readonly string[];
  readonly onChange: (selectedIds: string[]) => void;
}

const EVERYONE_KEY = 'everyone';
const CHIP_GAP_CLASS = { withEveryone: 'gap-1 sm:gap-2', instrumentsOnly: 'gap-2' } as const;
const CHIP_CLASS = chipVariants({ tone: 'choice', size: 'md' });

// @FollowsBlueprint molecule-presentational
export function InstrumentToggleGroup({
  label,
  instruments,
  everyoneLabel,
  selectedIds,
  onChange,
}: InstrumentToggleGroupProps): JSX.Element {
  const choose = (keys: ReadonlySet<Key>): void => {
    const isEveryonePicked = keys.has(EVERYONE_KEY) && selectedIds.length > 0;
    if (isEveryonePicked) {
      onChange([]);
      return;
    }
    onChange(
      instruments
        .filter((instrument) => keys.has(instrument.id))
        .map((instrument) => instrument.id),
    );
  };
  const gapClass = CHIP_GAP_CLASS[everyoneLabel === undefined ? 'instrumentsOnly' : 'withEveryone'];
  const namedInWords = selectInstrumentIdsNamedInWords(instruments);
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="multiple"
      selectedKeys={selectedIds.length === 0 ? [EVERYONE_KEY] : selectedIds}
      onSelectionChange={choose}
      className={composeClassName('flex flex-wrap', gapClass)}
    >
      {everyoneLabel === undefined ? null : (
        <ToggleButton id={EVERYONE_KEY} className={CHIP_CLASS}>
          {everyoneLabel}
        </ToggleButton>
      )}
      {instruments.map((instrument) => (
        <ToggleButton
          key={instrument.id}
          id={instrument.id}
          aria-label={instrument.name}
          className={CHIP_CLASS}
        >
          <span title={instrument.name} className="inline-flex items-center gap-1.5">
            <Icon name={INSTRUMENT_ICON_GLYPH[instrument.icon]} />
            {namedInWords.has(instrument.id) ? instrument.name : null}
          </span>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
