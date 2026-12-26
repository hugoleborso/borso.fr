/** @Feature sessions */

import type { JSX } from 'react';
import type { ChannelKind } from '../../lib/stage-wiring.core';
import type { ChannelRow } from '../../routes/sessions/gear-stage.core';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
import { ListRow } from './ListRow';
import { ReadableText } from './ReadableText';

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
    <div className="flex min-h-0 flex-col gap-2">
      {note === null ? null : <p className="m-0 text-meta text-warn">{note}</p>}
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the channels are one list of like rows, the only thing that scrolls on this screen
        className="relative m-0 list-none p-0 in-data-fits-screen:min-h-12 in-data-fits-screen:overflow-y-auto in-data-fits-screen:overscroll-contain"
      >
        {rows.map((row) => (
          <li
            key={row.channel}
            className="relative isolate flex items-center gap-3 border-b border-rule"
          >
            <ListRow
              isChevronShown={false}
              isCoveringItsRow
              onClick={() => onSelect(row.itemId)}
              className="min-h-12 min-w-0 flex-1"
            >
              <span
                className={composeClassName(
                  'w-11 shrink-0 rounded-pill py-0.5 text-center font-mono text-meta font-medium',
                  CHANNEL_TONE_CLASS[row.kind],
                )}
              >
                {row.channel}
              </span>
              <RecordName name={row.label} className="flex-1 text-body" />
            </ListRow>
            {row.model === null ? null : (
              <ReadableText
                name={row.label}
                text={row.model}
                className="max-w-2/5 text-meta text-ink-soft"
              />
            )}
            <Icon name="chevR" className="shrink-0 text-ink-faint" />
          </li>
        ))}
      </ul>
    </div>
  );
}
