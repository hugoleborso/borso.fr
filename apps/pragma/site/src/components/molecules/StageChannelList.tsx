/** @Feature sessions */

import type { JSX } from 'react';
import type { ChannelKind } from '../../lib/stage-wiring.core';
import type { ChannelRow } from '../../routes/sessions/gear-stage.core';
import { composeClassName } from '../atoms/class-name.utils';
import { ListRow } from './ListRow';

export interface StageChannelListProps {
  readonly rows: readonly ChannelRow[];
  readonly note: string | null;
  readonly onSelect: (itemId: string) => void;
}

const CHANNEL_TONE_CLASS = {
  input: 'bg-accent-soft text-accent-strong',
  aux: 'bg-warn-soft text-warn',
  output: 'bg-sunk text-ink',
} as const satisfies Readonly<Record<ChannelKind, string>>;

// @FollowsBlueprint molecule-presentational
export function StageChannelList({ rows, note, onSelect }: StageChannelListProps): JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      {note === null ? null : <p className="m-0 text-meta text-warn">{note}</p>}
      <ul className="m-0 list-none p-0">
        {rows.map((row) => (
          <li key={row.channel} className="border-b border-rule">
            <ListRow onClick={() => onSelect(row.itemId)} className="min-h-12">
              <span
                className={composeClassName(
                  'w-11 shrink-0 rounded-pill py-0.5 text-center font-mono text-meta font-medium',
                  CHANNEL_TONE_CLASS[row.kind],
                )}
              >
                {row.channel}
              </span>
              <span className="min-w-0 flex-1 text-body">{row.label}</span>
              <span className="max-w-2/5 break-words text-meta text-ink-soft">{row.model}</span>
            </ListRow>
          </li>
        ))}
      </ul>
    </div>
  );
}
