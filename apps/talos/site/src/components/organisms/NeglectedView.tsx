import { type JSX, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { composeClassName } from '../atoms/class-name.utils';
import { QueryState } from '../molecules/QueryState';
import { useRelations } from '../../lib/queries/relations.queries';
import { layoutScatter, selectCallList } from './neglected-scatter.core';

export interface NeglectedViewProps {
  readonly onCentre: (pageId: string) => void;
}

interface PlotSize {
  readonly width: number;
  readonly height: number;
}

const LABEL_LIFT_PX = 9;
const TICK_DROP_PX = 18;
const GRIDLINE_LABEL_GAP_PX = 8;
const GRIDLINE_LABEL_DROP_PX = 4;
const AXIS_LABEL_LIFT_PX = 4;
const ZONE_LABEL_INSET_PX = 4;
const ZONE_LABEL_DROP_PX = 14;
const ZONE_OPACITY = 0.08;
const HALO_STYLE = {
  paintOrder: 'stroke',
  stroke: 'var(--color-bg)',
  strokeWidth: 4,
} as const;

// @FollowsBlueprint organism-query-owning
export function NeglectedView({ onCentre }: NeglectedViewProps): JSX.Element {
  const { t } = useTranslation();
  const relations = useRelations();
  const [size, setSize] = useState<PlotSize>({ width: 0, height: 0 });
  const measure = useCallback((element: HTMLDivElement) => {
    const observer = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  if (relations.data === undefined) {
    return <QueryState isPending={relations.isPending} onRetry={() => void relations.refetch()} />;
  }
  if (relations.data.generatedAt === null) {
    return (
      <p className="m-0 py-4 text-body-sm text-ink-muted">{t('graph.neglected.not-computed')}</p>
    );
  }
  const people = relations.data.toReconnect;
  if (people.length === 0) {
    return <p className="m-0 py-4 text-body-sm text-ink-muted">{t('graph.neglected.nobody')}</p>;
  }
  const layout = layoutScatter(people, size.width, size.height);
  const callList = selectCallList(people);
  const { plot } = layout;
  return (
    <div className="flex flex-col min-h-0 flex-1">
      <p className="m-0 mb-2 text-caption text-ink-muted">{t('graph.neglected.intro')}</p>
      <div ref={measure} className="relative min-h-0 flex-1">
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${String(size.width)} ${String(size.height)}`}
          className="absolute inset-0 size-full text-caption"
        >
          <rect
            x={layout.thresholdX}
            y={plot.top}
            width={Math.max(0, plot.right - layout.thresholdX)}
            height={Math.max(0, plot.bottom - plot.top)}
            fill="var(--color-danger)"
            opacity={ZONE_OPACITY}
          />
          <text
            x={plot.right - ZONE_LABEL_INSET_PX}
            y={plot.top + ZONE_LABEL_DROP_PX}
            textAnchor="end"
            fontWeight="700"
            fill="var(--color-danger)"
          >
            {t('graph.neglected.beyond')}
          </text>
          {layout.closenessLines.map((line) => (
            <g key={line.closeness}>
              <line
                x1={plot.left}
                x2={plot.right}
                y1={line.y}
                y2={line.y}
                stroke="var(--color-line)"
              />
              <text
                x={plot.left - GRIDLINE_LABEL_GAP_PX}
                y={line.y + GRIDLINE_LABEL_DROP_PX}
                textAnchor="end"
                fill="var(--color-ink-muted)"
              >
                {line.closeness}
              </text>
            </g>
          ))}
          {layout.dayTicks.map((tick) => (
            <text
              key={tick.days}
              x={tick.x}
              y={plot.bottom + TICK_DROP_PX}
              textAnchor="middle"
              fill="var(--color-ink-muted)"
            >
              {t('graph.neglected.day-tick', { days: tick.days })}
            </text>
          ))}
          <text x={plot.left} y={plot.top - AXIS_LABEL_LIFT_PX} fill="var(--color-ink-muted)">
            {t('graph.neglected.closeness-axis')}
          </text>
          {layout.points.map((point) =>
            point.label === null ? null : (
              <text
                key={point.page}
                x={point.labelX}
                y={point.y - LABEL_LIFT_PX}
                textAnchor="middle"
                fontWeight={point.isBeyondThreshold ? '700' : '400'}
                fill="var(--color-ink)"
                style={HALO_STYLE}
              >
                {point.label}
              </text>
            ),
          )}
        </svg>
        {layout.points.map((point) => (
          <button
            key={point.page}
            type="button"
            aria-label={t('graph.neglected.dot-name', {
              title: point.title,
              closeness: point.closeness,
              count: point.silentDays,
            })}
            onClick={() => onCentre(point.page)}
            style={{ left: point.x, top: point.y }}
            className="absolute flex items-center justify-center size-6 -translate-x-1/2 -translate-y-1/2 p-0 bg-transparent border-0 cursor-pointer"
          >
            <span
              className={composeClassName(
                'block rounded-full',
                point.isBeyondThreshold ? 'size-3 bg-danger' : 'size-2.5 bg-line-strong',
              )}
            />
          </button>
        ))}
      </div>
      <div className="shrink-0 mt-2 mb-2 text-body-sm">
        <p className="m-0 font-semibold">{t('graph.neglected.call-first')}</p>
        {callList.length === 0 ? (
          <p className="m-0 text-ink-muted">{t('graph.neglected.nobody-beyond')}</p>
        ) : (
          <ul className="flex flex-wrap gap-x-3 m-0 p-0 list-none">
            {callList.map((person) => (
              <li key={person.page}>
                <button
                  type="button"
                  onClick={() => onCentre(person.page)}
                  className="inline-flex items-baseline gap-1 min-h-11 p-0 bg-transparent border-0 font-[inherit] text-ink cursor-pointer"
                >
                  <span className="font-semibold">{person.title}</span>
                  <span className="font-mono text-caption text-ink-muted">
                    {t('graph.neglected.call-days', { days: person.silentDays })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
