import type { PlayerColour } from '@domain/game-settings.types';
import {
  CHART_HEIGHT,
  CHART_LEFT,
  CHART_RIGHT,
  CHART_WIDTH,
  drawPolyline,
  placeHeight,
  readChartScale,
} from '@site/lib/history/points-chart.utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

export interface PointsLine {
  readonly seat: number;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly points: readonly number[];
}

interface PointsOverTimeChartProps {
  readonly lines: readonly PointsLine[];
  readonly pointTarget: number;
}

// @FollowsBlueprint atom-plain
export function PointsOverTimeChart({ lines, pointTarget }: PointsOverTimeChartProps) {
  const { t } = useTranslation('history');
  const botName = t('bot');
  const scale = readChartScale(
    lines.map((line) => line.points),
    pointTarget,
  );
  const targetHeight = placeHeight(pointTarget, scale);
  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="h-36 w-full"
        role="img"
        aria-label={t('stats.pointsOverTime')}
      >
        <line
          x1={CHART_LEFT}
          x2={CHART_RIGHT}
          y1={targetHeight}
          y2={targetHeight}
          className="stroke-gold"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        {lines.map((line) => (
          <g key={line.seat} fill="none" strokeLinejoin="round" strokeLinecap="round">
            <polyline
              points={drawPolyline(line.points, scale)}
              stroke={paintPlayerColour(line.colour).edge}
              strokeWidth="5"
            />
            <polyline
              points={drawPolyline(line.points, scale)}
              stroke={paintPlayerColour(line.colour).fill}
              strokeWidth="3"
            />
          </g>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {lines.map((line) => (
          <span key={line.seat} className="flex items-center gap-1">
            <span
              aria-hidden="true"
              className="size-3 rounded-full border"
              style={{
                backgroundColor: paintPlayerColour(line.colour).fill,
                borderColor: paintPlayerColour(line.colour).edge,
              }}
            />
            {line.nickname || botName}
            <span className="font-display">{line.points.at(-1) ?? 0}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
