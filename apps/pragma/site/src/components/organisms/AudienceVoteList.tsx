/** @Feature audience-voting */

import type { JSX } from 'react';
import { PoolSongRow } from '../molecules/PoolSongRow';
import { useCastVote, useRetractVote } from '../../lib/queries/audience.queries';

export interface AudienceVoteListRound {
  readonly id: string;
  readonly isOpen: boolean;
}

export interface AudienceVotePoolEntry {
  readonly songId: string;
  readonly title: string;
  readonly artist: string;
  readonly status: string;
  readonly voteCount: number;
}

export interface AudienceVoteListProps {
  readonly sessionId: string;
  readonly ballotToken: string | null;
  readonly round: AudienceVoteListRound;
  readonly pool: readonly AudienceVotePoolEntry[];
  readonly ownVotes: readonly string[];
}

// @FollowsBlueprint organism-mutation-panel
export function AudienceVoteList({
  sessionId,
  ballotToken,
  round,
  pool,
  ownVotes,
}: AudienceVoteListProps): JSX.Element {
  const castVote = useCastVote();
  const retractVote = useRetractVote();

  const toggleVote = (songId: string, isChosen: boolean): void => {
    if (ballotToken === null) return;
    const variables = { sessionId, roundId: round.id, songId, ballotToken };
    if (isChosen) {
      retractVote.mutate(variables);
      return;
    }
    castVote.mutate(variables);
  };

  return (
    <ul className="list-none p-0 m-0 flex flex-col gap-2">
      {pool.map((entry) => {
        const isChosen = ownVotes.includes(entry.songId);
        return (
          <li key={entry.songId}>
            <PoolSongRow
              title={entry.title}
              artist={entry.artist}
              status={entry.status}
              voteCount={entry.voteCount}
              isChosenByThisBallot={isChosen}
              // eslint-disable-next-line borso/row-waits-for-itself -- no send is read here, and a closed round takes no vote at all
              isDisabled={ballotToken === null || !round.isOpen}
              onToggle={() => toggleVote(entry.songId, isChosen)}
            />
          </li>
        );
      })}
    </ul>
  );
}
