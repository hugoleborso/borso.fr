import { useState } from 'react';
import { useSidewaysDrag } from '../../lib/sideways-drag.hook';
import { layoutBars3d, wrapAngle } from './bars-3d-drawing.utils';
import type { CrossingPlot } from './chart-drawing.types';
import { ChartTexts } from './ChartTexts';
import { selectHeatClass } from './heat-class.core';
import { HeatKey } from './HeatKey';

const OPENING_ANGLE = 35;
const DEGREES_PER_PIXEL = 0.6;
const LARGEST_ANGLE = 359;
const KEYBOARD_STEP = 5;

interface Bars3dDrawingProps extends CrossingPlot {
  readonly label: string;
  readonly angleLabel: string;
}

// @FollowsBlueprint atom-plain
export function Bars3dDrawing({ label, angleLabel, ...plot }: Bars3dDrawingProps) {
  const [angle, setAngle] = useState(OPENING_ANGLE);
  const drag = useSidewaysDrag((movedBy) => {
    setAngle((current) => wrapAngle(current - movedBy * DEGREES_PER_PIXEL));
  });
  const { size, labelSize } = plot;
  const { floor, grid, leaders, bars, texts, heatKey } = layoutBars3d({ ...plot, angle });
  return (
    <div
      {...drag}
      className="relative cursor-grab touch-pan-y select-none active:cursor-grabbing has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink"
    >
      <svg
        role="img"
        aria-label={label}
        width={size.width}
        height={size.height}
        fontSize={labelSize}
      >
        <path d={floor} className="fill-sunk" />
        {grid.map((path) => (
          <path key={path} d={path} className="stroke-line" />
        ))}
        {leaders.map(({ key, path }) => (
          <path key={key} d={path} fill="none" className="stroke-ink-faint/60" />
        ))}
        {bars.map(({ key, heatStep, top, columnFace, rowFace }) => (
          <g key={key} className={selectHeatClass(heatStep)}>
            <path
              d={columnFace}
              className="fill-[color-mix(in_srgb,currentColor_72%,var(--color-ink))]"
            />
            <path
              d={rowFace}
              className="fill-[color-mix(in_srgb,currentColor_86%,var(--color-ink))]"
            />
            <path d={top} className="fill-current" />
          </g>
        ))}
        <ChartTexts texts={texts} />
        {heatKey === null ? null : <HeatKey layout={heatKey} />}
      </svg>
      <input
        type="range"
        min={0}
        max={LARGEST_ANGLE}
        step={KEYBOARD_STEP}
        value={Math.round(angle)}
        aria-label={angleLabel}
        aria-valuetext={`${Math.round(angle)}°`}
        onChange={(event) => {
          setAngle(event.target.valueAsNumber);
        }}
        className="pointer-events-none absolute inset-0 size-full opacity-0"
      />
    </div>
  );
}
