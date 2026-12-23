import type { CompetitionPhase } from '@domain/competition.types';
import type { RankedMember } from '../../lib/queries/standings.queries';

const LONGEST_HUGE_FIGURE = 3;
const LONGEST_LARGE_FIGURE = 4;

type PlaceLabelKey = 'standings.place-none' | 'standings.place-first' | 'standings.place';
type FigureSize = 'huge' | 'large' | 'medium';

export interface OwnScore {
  readonly rank: number;
  readonly points: number;
  readonly placeKey: PlaceLabelKey;
  readonly figureSize: FigureSize;
}

const UNRANKED = { rank: 0, points: 0 };

function selectPlaceKey(rank: number): PlaceLabelKey {
  if (rank === UNRANKED.rank) return 'standings.place-none';
  return rank === 1 ? 'standings.place-first' : 'standings.place';
}

function selectFigureSize(points: number, phase: CompetitionPhase): FigureSize {
  const { length } = String(points);
  if (phase === 'over' || length > LONGEST_LARGE_FIGURE) return 'medium';
  return length > LONGEST_HUGE_FIGURE ? 'large' : 'huge';
}

// @FollowsBlueprint core-view-projection
export function composeOwnScore(
  memberId: string,
  ranking: readonly RankedMember[],
  phase: CompetitionPhase,
): OwnScore {
  const { rank, points } = ranking.find((candidate) => candidate.memberId === memberId) ?? UNRANKED;
  return {
    rank,
    points,
    placeKey: selectPlaceKey(rank),
    figureSize: selectFigureSize(points, phase),
  };
}
