/** @Feature boards */

import { SLIDER_MODES } from '@domain/board.types';
import { useTranslation } from 'react-i18next';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { SelectField } from '../molecules/SelectField';
import { findSliderMode, listSliderOptions, readSliderValue } from './component-editor.core';
import type { ComponentPanelProps } from './component-panel.types';
import { readSlice } from './component-wishes.core';

const LABEL_KEY_BY_MODE = {
  until: 'boards.slider-mode.until',
  only: 'boards.slider-mode.only',
} as const;

// @FollowsBlueprint organism-presentational
export function ComponentSliderPanel({ component, data, onChange }: ComponentPanelProps) {
  const { t } = useTranslation();
  const { nameDimension } = useBoardWording(data);
  const slice = readSlice(component);
  const slider = findSliderMode(slice);
  return (
    <>
      <SelectField
        label={t('boards.field.slid')}
        value={readSliderValue(slice)}
        options={listSliderOptions(nameDimension, t('boards.no-slider'))}
        onPick={onChange}
      />
      {slider === null ? null : (
        <SegmentedChoice
          legend={t('boards.slider-mode.legend')}
          options={SLIDER_MODES.map((mode) => ({ value: mode, label: t(LABEL_KEY_BY_MODE[mode]) }))}
          value={slider.mode}
          onChange={(mode) => {
            onChange({ slider: { ...slider, mode } });
          }}
        />
      )}
    </>
  );
}
