import type { BoardComponent, BoardSlider, Dimension, Measure } from '@domain/board.types';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardData } from './board-facts.core';
import type { LightComponent, LightReading } from './board-reading.core';
import type { ChartAbsence, ValueGroup } from './board-series.core';
import {
  composeComponentTitle,
  describeAbsence,
  describeBubbleSize,
  describeDimension,
  describeFigure,
  describeLight,
  describeMeasure,
  describePosition,
  describeShare,
  describeValue,
  describeValueGroup,
  listValueNames,
} from './board-wording.core';

// @FollowsBlueprint hook-stateless-callback
export function useBoardWording(data: BoardData) {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      nameComponent: (component: BoardComponent) => composeComponentTitle(component, data, t),
      writeFigure: (measure: Measure, value: number | null) => describeFigure(measure, value, t),
      nameMeasure: (measure: Measure) => describeMeasure(measure, t),
      nameBubbleSize: (measure: Measure) => describeBubbleSize(measure, t),
      writeLight: (light: LightComponent, reading: LightReading) =>
        describeLight(light, reading, t),
      nameGroup: (dimension: Dimension, group: ValueGroup) =>
        describeValueGroup(dimension, group, data, t),
      listCategoryNames: (dimension: Dimension, value: string) =>
        listValueNames(dimension, value, data, t),
      nameDimension: (dimension: Dimension) => describeDimension(dimension, t),
      nameValue: (dimension: Dimension, value: string) => describeValue(dimension, value, data, t),
      nameShare: () => t('boards.share'),
      writeShare: describeShare,
      writePosition: (slider: BoardSlider, value: string) =>
        describePosition(slider, value, data, t),
      writeAbsence: (absence: ChartAbsence) => describeAbsence(absence, t),
      writeRest: (count: number) => t('boards.rest', { count }),
    }),
    [data, t],
  );
}
