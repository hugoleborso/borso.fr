import type { ReactNode } from 'react';
import type { ElementSize } from '../../lib/element-size.core';

export interface ChartTap {
  readonly x: number;
  readonly y: number;
  readonly seriesKey: string | null;
}

interface ChartCanvasProps {
  readonly label: string;
  readonly size: ElementSize;
  readonly labelSize?: number;
  readonly onTap?: ((tap: ChartTap) => void) | undefined;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ChartCanvas({ label, size, labelSize, onTap, children }: ChartCanvasProps) {
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the names of the table beside the chart do the same for a keyboard and a screen reader.
    <svg
      role="img"
      aria-label={label}
      width={size.width}
      height={size.height}
      fontSize={labelSize}
      onClick={({ target, currentTarget, clientX, clientY }) => {
        const { left, top } = currentTarget.getBoundingClientRect();
        const seriesKey = target instanceof SVGElement ? target.getAttribute('data-series') : null;
        onTap?.({ x: clientX - left, y: clientY - top, seriesKey });
      }}
    >
      {children}
    </svg>
  );
}
