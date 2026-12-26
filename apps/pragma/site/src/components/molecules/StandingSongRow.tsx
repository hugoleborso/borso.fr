/** @Feature audience-voting */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '../atoms/Badge';
import { Chip } from '../atoms/Chip';
import { RecordName } from '../atoms/RecordName';
import { selectNotConcertReadyLabelKey } from './pool-song-row.core';

export interface StandingSongRowProps {
  readonly title: string;
  readonly artist: string;
  readonly status: string;
  readonly voteCount: number;
}

// @FollowsBlueprint molecule-presentational
export function StandingSongRow({
  title,
  artist,
  status,
  voteCount,
}: StandingSongRowProps): JSX.Element {
  const { t } = useTranslation();
  const notConcertReadyLabelKey = selectNotConcertReadyLabelKey(status);
  return (
    <div className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md border border-rule bg-leaf text-ink">
      <span className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="flex items-center gap-2 flex-wrap">
          <RecordName name={title} className="font-medium text-body" />
          {notConcertReadyLabelKey === null ? null : <Chip>{t(notConcertReadyLabelKey)}</Chip>}
        </span>
        <RecordName name={artist} lowPhoneLines="one" className="text-meta text-ink-soft" />
      </span>
      <Badge
        tone="mono"
        size="md"
        className="font-mono tabular-nums text-meta min-w-9 justify-center py-1"
      >
        {voteCount}
      </Badge>
    </div>
  );
}
