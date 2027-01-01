import type { CompetitionPhase } from '@domain/competition.types';
import type { RankedMember } from '../../lib/queries/standings.queries';
import { type PosterNameFit, selectPosterNameFit } from '../atoms/poster-name.core';

const LONGEST_HUGE_FIGURE = 3;
const LONGEST_LARGE_FIGURE = 4;

type PlaceLabelKey = 'standings.place-first' | 'standings.place';
type FigureSize = 'huge' | 'large' | 'medium';

export interface OwnScore {
  readonly rank: number;
  readonly points: number;
  readonly placeKey: PlaceLabelKey | null;
  readonly figureSize: FigureSize;
}

const UNRANKED = { rank: 0, points: 0 };

function selectPlaceKey(rank: number): PlaceLabelKey | null {
  if (rank === UNRANKED.rank) return null;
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

const LONG_SCORE = 1_000;
const WIDEST_SCORE = 10_000;
const LETTERS_THE_WIDEST_SCORE_TAKES = 2;

export interface OwnPosterView {
  readonly nameFit: PosterNameFit;
  readonly score: { readonly points: number; readonly figureSize: 'small' | 'medium' } | null;
}

export function describeOwnPoster(
  member: { readonly id: string; readonly pseudo: string },
  ranking: readonly RankedMember[] | undefined,
  phase: CompetitionPhase,
): OwnPosterView {
  if (ranking === undefined) return { nameFit: selectPosterNameFit(member.pseudo), score: null };
  const { points } = composeOwnScore(member.id, ranking, phase);
  const lettersBeside = points >= WIDEST_SCORE ? LETTERS_THE_WIDEST_SCORE_TAKES : 0;
  return {
    nameFit: selectPosterNameFit(member.pseudo, lettersBeside),
    score: { points, figureSize: points >= LONG_SCORE ? 'small' : 'medium' },
  };
}
