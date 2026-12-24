/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { prepareValues } from '../../lib/board-data/board-values.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { Sheet } from '../molecules/Sheet';
import { selectTileTone, TILE_TONE_CLASS } from './board-tile.core';
import { BoardDrawing } from './BoardDrawing';
import { BoardValues } from './BoardValues';

interface BoardComponentSheetProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
  readonly position: number;
  readonly sliderBar: ReactNode;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function BoardComponentSheet({
  component,
  data,
  position,
  sliderBar,
  onClose,
}: BoardComponentSheetProps) {
  const { t } = useTranslation();
  const wording = useBoardWording(data);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const readValues = useMemo(
    () => prepareValues(component, data, wording),
    [component, data, wording],
  );

  const onFocus = useCallback((key: string | null) => {
    setFocusedKey((current) => (current === key ? null : key));
  }, []);
  const drawing = useMemo(
    () => (
      <BoardDrawing
        kind={component.kind}
        component={component}
        data={data}
        position={position}
        focus={{ focusedKey, onFocus }}
      />
    ),
    [component, data, position, focusedKey, onFocus],
  );
  const title = wording.nameComponent(component);

  return (
    <Sheet title={title === '' ? t('boards.kind.text') : title} width="board" onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col sideways:flex-row lg:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 basis-0 flex-col">
          <div
            className={clsx(
              'flex min-h-0 flex-1 p-4 lg:p-8',
              TILE_TONE_CLASS[selectTileTone(component)],
            )}
          >
            <div className="relative min-w-0 flex-1">{drawing}</div>
          </div>
          {sliderBar}
        </div>
        {readValues === null ? null : (
          <BoardValues values={readValues(position, focusedKey)} onOpen={onFocus} />
        )}
      </div>
    </Sheet>
  );
}
