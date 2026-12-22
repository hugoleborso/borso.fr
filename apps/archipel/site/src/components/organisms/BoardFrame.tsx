import type { ReactNode } from 'react';
import type { Bounds } from '@site/lib/board/board-layout.core';
import { type BoardTap, type MeasuredViewport, useBoardCamera } from './board-camera.hook';

interface BoardFrameProps {
  readonly bounds: Bounds;
  readonly measured: MeasuredViewport;
  readonly label: string;
  readonly onTap: (tap: BoardTap) => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function BoardFrame({ bounds, measured, label, onTap, children }: BoardFrameProps) {
  const { visible, gestureHandlers } = useBoardCamera(bounds, measured.viewport, onTap);
  return (
    <svg
      viewBox={`${visible.left} ${visible.top} ${visible.width} ${visible.height}`}
      preserveAspectRatio="xMidYMid meet"
      className="block h-full w-full touch-none"
      role="group"
      aria-label={label}
      ref={measured.measureRef}
      {...gestureHandlers}
    >
      {children}
    </svg>
  );
}
