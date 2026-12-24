/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import { type ReactNode, useMemo } from 'react';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { BoardDrawing } from './BoardDrawing';

const LOOK_BY_ACTION = {
  enlarge: {
    cursor: 'cursor-zoom-in',
    title: 'line-clamp-3',
    wideTitle: 'line-clamp-1 [@container(min-height:6rem)]:line-clamp-3',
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
  readonly positionNote: ReactNode;
  readonly action: keyof typeof LOOK_BY_ACTION;
  readonly actionLabel: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint organism-presentational
export function TileFace({
  component,
  data,
  position,
  positionNote,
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
        'relative flex min-h-0 flex-1 flex-col overflow-clip @container-size',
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
      <div className="flex min-h-0 flex-1 flex-col gap-0.5 px-2.5 py-1 [@container(min-height:4.5rem)]:py-1.5 [@container(min-height:6rem)]:gap-1 [@container(min-height:6rem)]:py-2 lg:gap-2! lg:px-4 lg:py-3!">
        {title === '' ? null : (
          <div
            className={clsx(
              'shrink-0',
              positionNote !== null && 'gap-x-2 low-tile:flex low-tile:items-baseline',
              positionNote !== null &&
                (component.cells === 1 ? 'low-tile:flex-wrap' : 'low-tile:justify-between'),
            )}
          >
            <h2
              className={clsx(
                'text-[0.8125rem] leading-[1.15] font-bold wrap-break-word lg:text-base lg:leading-tight',
                component.cells === 1 ? look.title : look.wideTitle,
                positionNote !== null && 'low-tile:line-clamp-1!',
              )}
            >
              {title}
            </h2>
            {positionNote}
          </div>
        )}
        <div className="relative min-h-0 flex-1">{drawing}</div>
      </div>
    </div>
  );
}
