/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import { useMemo } from 'react';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { BoardDrawing } from './BoardDrawing';

const LOOK_BY_ACTION = {
  enlarge: {
    cursor: 'cursor-zoom-in',
    title: 'line-clamp-3',
    wideTitle: 'line-clamp-1 [@container(min-height:5rem)]:line-clamp-3',
  },
  edit: {
    cursor: 'cursor-pointer',
    title: 'line-clamp-1 lg:line-clamp-3',
    wideTitle: 'line-clamp-1 lg:line-clamp-3',
  },
} as const;

interface TileFaceProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
  readonly position: number;
  readonly action: keyof typeof LOOK_BY_ACTION;
  readonly actionLabel: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint organism-presentational
export function TileFace({
  component,
  data,
  position,
  action,
  actionLabel,
  onOpen,
}: TileFaceProps) {
  const title = useBoardWording(data).nameComponent(component);
  const look = LOOK_BY_ACTION[action];
  const drawing = useMemo(
    () => (
      <BoardDrawing
        kind={component.kind}
        component={component}
        data={data}
        position={position}
        focus={null}
      />
    ),
    [component, data, position],
  );
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button inside sends the same click for a keyboard and a screen reader, and cannot hold the drawing, which has an angle of its own to turn
    <div
      onClick={onOpen}
      className={clsx(
        'relative flex min-h-0 flex-1 flex-col gap-1 overflow-clip @container-size px-2.5 py-2 lg:gap-2 lg:px-4 lg:py-3',
        look.cursor,
      )}
    >
      <button
        type="button"
        aria-label={actionLabel}
        className={clsx(
          'absolute inset-0 focus-visible:outline-current focus-visible:-outline-offset-3',
          look.cursor,
        )}
      />
      {title === '' ? null : (
        <h2
          className={clsx(
            'shrink-0 text-[0.8125rem] leading-[1.15] font-bold wrap-break-word lg:text-base lg:leading-tight',
            component.cells === 1 ? look.title : look.wideTitle,
          )}
        >
          {title}
        </h2>
      )}
      <div className="relative min-h-0 flex-1">{drawing}</div>
    </div>
  );
}
