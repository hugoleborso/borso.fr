/** @Feature standings */

import type { RankedMember } from '../../lib/queries/standings.queries';
import { RankedMemberRow } from '../molecules/RankedMemberRow';

interface RankingListProps {
  readonly ranking: readonly RankedMember[];
  readonly ownMemberId: string;
}

// @FollowsBlueprint organism-presentational
export function RankingList({ ranking, ownMemberId }: RankingListProps) {
  return (
    <ol>
      {ranking.map((member) => (
        <RankedMemberRow
          key={member.memberId}
          member={member}
          isOwn={member.memberId === ownMemberId}
        />
      ))}
    </ol>
  );
}
