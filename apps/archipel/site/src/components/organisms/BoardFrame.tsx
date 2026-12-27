import type { KeyboardEvent, ReactNode } from 'react';
import { isActivationKey } from '@site/lib/board/board-targets.core';
import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import type { Viewport } from './board-viewport.core';
import { type BoardTap, type MeasuredViewport, useBoardCamera } from './board-camera.hook';
import { useSeaShore } from './sea-shore.hook';

export interface ShownFrame {
  readonly visible: Bounds;
  readonly viewport: Viewport;
}

interface BoardFrameProps {
  readonly bounds: Bounds;
  readonly land: readonly Point[];
  readonly measured: MeasuredViewport;
  readonly label: string;
  readonly onTap: (tap: BoardTap) => void;
  readonly onActivate: (spotKey: string) => void;
  readonly children: ReactNode;
  readonly renderOver: ((frame: ShownFrame) => ReactNode) | null;
}

// @FollowsBlueprint organism-presentational
export function BoardFrame({
  bounds,
  land,
  measured,
  label,
  onTap,
  onActivate,
  children,
  renderOver,
}: BoardFrameProps) {
  const { visible, gestureHandlers } = useBoardCamera(bounds, measured.viewport, onTap);
  const { viewport } = measured;
  useSeaShore({ land, widerSand: 0, whole: bounds, visible, frame: measured.frame });
  const activateOnKey = (event: KeyboardEvent<SVGSVGElement>) => {
    const spot = event.target instanceof SVGElement ? event.target.dataset.spotKey : undefined;
    if (spot === undefined || !isActivationKey(event.key)) return;
    event.preventDefault();
    onActivate(spot);
  };
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys come up from the role=button spots drawn inside, so a drawing holds no handler that changes */}
      <svg
        viewBox={`${visible.left} ${visible.top} ${visible.width} ${visible.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="block h-full w-full touch-none overflow-visible"
        role="group"
        aria-label={label}
        ref={measured.measureRef}
        onKeyDown={activateOnKey}
        {...gestureHandlers}
      >
        {children}
      </svg>
      {renderOver === null || viewport === null ? null : renderOver({ visible, viewport })}
    </>
  );
}
