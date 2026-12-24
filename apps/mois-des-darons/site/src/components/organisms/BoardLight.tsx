/** @Feature boards */

import { readLight } from '../../lib/board-data/board-reading.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { Lamp } from '../atoms/Lamp';
import { keepWordsWhole } from './board-tile.core';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardLight({ component, data, position, focus }: DrawingProps<'light'>) {
  const { writeLight } = useBoardWording(data);
  const reading = readLight(component, data, position);
  const { label, detail } = writeLight(component, reading);
  return (
    <Lamp
      state={reading.isOn ? 'on' : 'off'}
      place={focus === null ? 'tile' : 'sheet'}
      label={keepWordsWhole(label)}
      detail={detail}
    />
  );
}
