import type { BoardComponent, Measure } from '@domain/board.types';
import { useTranslation } from 'react-i18next';
import type { BoardData } from './board-facts.core';
import type { LightComponent, LightReading } from './board-reading.core';
import { composeComponentTitle, describeFigure, describeLight } from './board-wording.core';

// @FollowsBlueprint hook-stateless-callback
export function useBoardWording(data: BoardData) {
  const { t } = useTranslation();
  return {
    nameComponent: (component: BoardComponent) => composeComponentTitle(component, data, t),
    writeFigure: (measure: Measure, value: number | null) => describeFigure(measure, value, t),
    writeLight: (light: LightComponent, reading: LightReading) => describeLight(light, reading, t),
  };
}
