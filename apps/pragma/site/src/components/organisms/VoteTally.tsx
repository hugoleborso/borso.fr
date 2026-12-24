/** @Feature setlist-voting */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { SongTally } from '../../lib/queries/voting.utils';
import { MEMBER_LOADING_COLOR } from '../atoms/member-palette.utils';
import { PointsBadge } from '../atoms/PointsBadge';
import { ScrollList } from '../atoms/ScrollList';
import { MemberChip } from '../molecules/MemberChip';

export interface TallyMember {
  readonly id: string;
  readonly firstName: string;
  readonly color: string;
}

export interface TallySong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
}

export interface VoteTallyProps {
  readonly tallies: readonly SongTally[];
  readonly songsById: ReadonlyMap<string, TallySong>;
  readonly membersById: ReadonlyMap<string, TallyMember>;
}

const UNKNOWN_MEMBER_COLOR = MEMBER_LOADING_COLOR;

// @FollowsBlueprint organism-presentational
export function VoteTally({ tallies, songsById, membersById }: VoteTallyProps): JSX.Element {
  const { t } = useTranslation();
  if (tallies.length === 0) {
    return <p className="text-meta text-ink-soft px-4 sm:px-9">{t('voting.tallyEmpty')}</p>;
  }
  return (
    <ScrollList isOrdered isMovedByPage className="flex flex-col gap-2 px-4 sm:px-9">
      {tallies.map((tally, rank) => (
        <li
          key={tally.songId}
          className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 rounded-lg border border-rule bg-leaf px-3 py-2"
        >
          <span className="w-6 text-right tabular-nums text-ink-soft">{rank + 1}</span>
          <div className="min-w-0 flex-1 basis-36">
            <p className="text-ink m-0 break-words">
              {songsById.get(tally.songId)?.title ?? tally.songId}
            </p>
            <p className="text-meta text-ink-soft m-0 break-words">
              {songsById.get(tally.songId)?.artist ?? ''}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {Object.entries(tally.pointsByMember).map(([memberId, points]) => (
              <span key={memberId} className="flex items-center gap-1">
                <MemberChip
                  memberName={membersById.get(memberId)?.firstName ?? '?'}
                  memberColor={membersById.get(memberId)?.color ?? UNKNOWN_MEMBER_COLOR}
                  size="xs"
                />
                <span className="text-meta tabular-nums text-ink-soft">{points}</span>
              </span>
            ))}
          </div>
          <PointsBadge points={tally.points} />
        </li>
      ))}
    </ScrollList>
  );
}
