/** @Feature standings */

import type { RankedMember, WaitingMember } from '../../lib/queries/standings.queries';
import { RankedMemberRow } from '../molecules/RankedMemberRow';

interface RankingListProps {
  readonly ranking: readonly RankedMember[];
  readonly waiting: readonly WaitingMember[];
  readonly ownMemberId: string;
}

// @FollowsBlueprint organism-presentational
export function RankingList({ ranking, waiting, ownMemberId }: RankingListProps) {
  const renderRow = (member: RankedMember | WaitingMember) => (
    <RankedMemberRow
      key={member.memberId}
      member={member}
      isOwn={member.memberId === ownMemberId}
    />
  );
  return (
    <>
      <ol className="contents">{ranking.map(renderRow)}</ol>
      <ul className="contents">{waiting.map(renderRow)}</ul>
    </>
  );
}
