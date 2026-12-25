/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { Bars3dDrawing } from '../atoms/Bars3dDrawing';
import { hasRoomForNames } from '../atoms/chart-labels.utils';
import { HeatDrawing } from '../atoms/HeatDrawing';
import type { DrawingProps } from './board-drawing.types';
import { BoardCrossing } from './BoardCrossing';

// @FollowsBlueprint organism-presentational
export function BoardBars3d(props: DrawingProps<'bars-3d'>) {
  const { t } = useTranslation();
  return (
    <BoardCrossing
      {...props}
      drawCrossing={(plot, label) => {
        const isTallEnough = hasRoomForNames(plot.size);
        return isTallEnough ? (
          <Bars3dDrawing {...plot} label={label} angleLabel={t('boards.view-angle')} />
        ) : (
          <HeatDrawing {...plot} label={label} />
        );
      }}
    />
  );
}
