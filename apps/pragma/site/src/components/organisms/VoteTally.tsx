/** @Feature setlist-voting */

import { findKnown, type RowsById } from '../../lib/found-row.utils';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { SongTally } from '../../lib/queries/voting.utils';
import { PointsBadge } from '../atoms/PointsBadge';
import { RecordName } from '../atoms/RecordName';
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
  readonly songsById: RowsById<TallySong>;
  readonly membersById: RowsById<TallyMember>;
}

// @FollowsBlueprint organism-presentational
export function VoteTally({ tallies, songsById, membersById }: VoteTallyProps): JSX.Element {
  const { t } = useTranslation();
  if (tallies.length === 0) {
    return <p className="text-meta text-ink-soft px-4 sm:px-9">{t('voting.tallyEmpty')}</p>;
  }
  return (
    <ol className="list-none p-0 m-0 flex flex-col gap-2 px-4 low-phone:gap-1 sm:px-9">
      {tallies.map((tally, rank) => (
        <li
          key={tally.songId}
          className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 rounded-lg border border-rule bg-leaf px-3 py-2 low-phone:py-1"
        >
          <span className="w-6 text-right tabular-nums text-ink-soft">{rank + 1}</span>
          <div className="min-w-0 flex-1 basis-36 low-phone:basis-24">
            <p className="text-ink m-0">
              <RecordName name={findKnown(songsById, tally.songId)?.title ?? ''} />
            </p>
            <p className="text-meta text-ink-soft m-0">
              <RecordName
                name={findKnown(songsById, tally.songId)?.artist ?? ''}
                lowPhoneLines="one"
              />
            </p>
          </div>
          <div className="flex items-center gap-1">
            {Object.entries(tally.pointsByMember).map(([memberId, points]) => {
              const member = findKnown(membersById, memberId);
              return (
                <span key={memberId} className="flex items-center gap-1">
                  {member === undefined ? null : (
                    <MemberChip
                      memberName={member.firstName}
                      memberColor={member.color}
                      size="xs"
                    />
                  )}
                  <span className="text-meta tabular-nums text-ink-soft">{points}</span>
                </span>
              );
            })}
          </div>
          <PointsBadge points={tally.points} />
        </li>
      ))}
    </ol>
  );
}
