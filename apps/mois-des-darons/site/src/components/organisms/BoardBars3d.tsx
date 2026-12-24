/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { Bars3dDrawing } from '../atoms/Bars3dDrawing';
import type { DrawingProps } from './board-drawing.types';
import { BoardCrossing } from './BoardCrossing';

// @FollowsBlueprint organism-presentational
export function BoardBars3d(props: DrawingProps<'bars-3d'>) {
  const { t } = useTranslation();
  return (
    <BoardCrossing
      {...props}
      drawCrossing={(plot, label) => (
        <Bars3dDrawing {...plot} label={label} angleLabel={t('boards.view-angle')} />
      )}
    />
  );
}
