/** @Feature boards */

import { DIMENSIONS } from '@domain/board.types';
import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { FilterChip } from '../atoms/FilterChip';
import { SelectField } from '../molecules/SelectField';
import {
  clearFilter,
  countKeptValues,
  listFilterChoices,
  selectFilterLayout,
  selectFirstFilteredDimension,
  toggleFilterValue,
  writeFilterLabel,
} from './component-filters.core';
import type { ComponentPanelProps } from './component-panel.types';
import { readSlice } from './component-wishes.core';

const CLASS_BY_LAYOUT = {
  numbers: 'grid-cols-7 [&_button]:px-0',
  names: 'grid-cols-2',
} as const;

// @FollowsBlueprint organism-presentational
export function ComponentFiltersPanel({ component, data, onChange }: ComponentPanelProps) {
  const { t } = useTranslation();
  const { nameDimension, listCategoryNames } = useBoardWording(data);
  const slice = readSlice(component);
  const [dimension, setDimension] = useState(() => selectFirstFilteredDimension(slice));
  const layout = selectFilterLayout(dimension);
  return (
    <>
      <SelectField
        label={t('boards.field.filtered')}
        value={dimension}
        options={DIMENSIONS.map((known) => ({
          value: known,
          label: writeFilterLabel(nameDimension(known), countKeptValues(slice, known)),
          patch: known,
        }))}
        onPick={setDimension}
      />
      <ul
        key={dimension}
        className={clsx(
          // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the editor, the values a filter can keep
          'grid min-h-0 flex-1 auto-rows-min gap-1 overflow-y-auto overscroll-contain',
          CLASS_BY_LAYOUT[layout],
        )}
      >
        <li className={layout === 'numbers' ? 'col-span-2' : undefined}>
          <FilterChip
            name={t('boards.keep-all')}
            shownName={t('boards.keep-all')}
            isKept={countKeptValues(slice, dimension) === 0}
            onToggle={() => {
              onChange(clearFilter(slice, dimension));
            }}
          />
        </li>
        {listFilterChoices(slice, dimension, data, listCategoryNames).map(
          ({ value, ...choice }) => (
            <li key={value}>
              <FilterChip
                {...choice}
                onToggle={() => {
                  onChange(toggleFilterValue(slice, dimension, value));
                }}
              />
            </li>
          ),
        )}
      </ul>
    </>
  );
}
