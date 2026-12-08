import type { JSX } from 'react';
import { KindDot } from '../atoms/KindDot';

export interface KindLegendEntry {
  readonly kind: string;
  readonly label: string;
  readonly colorVariable: string;
}

export interface KindLegendProps {
  readonly label: string;
  readonly entries: readonly KindLegendEntry[];
  readonly closedLinkLabel: string;
}

const DASH_SAMPLE_WIDTH = 18;
const DASH_SAMPLE_HEIGHT = 8;

// @FollowsBlueprint molecule-presentational
export function KindLegend({ label, entries, closedLinkLabel }: KindLegendProps): JSX.Element {
  return (
    <ul
      aria-label={label}
      className="flex flex-wrap gap-x-2.5 gap-y-0.5 m-0 py-1.5 p-0 list-none text-caption text-ink-muted"
    >
      {entries.map((entry) => (
        <li key={entry.kind} className="flex items-center gap-1">
          <KindDot colorVariable={entry.colorVariable} />
          {entry.label}
        </li>
      ))}
      <li className="flex items-center gap-1">
        <svg
          width={DASH_SAMPLE_WIDTH}
          height={DASH_SAMPLE_HEIGHT}
          aria-hidden="true"
          className="text-ink-faint"
        >
          <line
            x1="0"
            y1="4"
            x2={DASH_SAMPLE_WIDTH}
            y2="4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="3 3"
          />
        </svg>
        {closedLinkLabel}
      </li>
    </ul>
  );
}
