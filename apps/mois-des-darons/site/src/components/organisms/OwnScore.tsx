/** @Feature standings */

import type { CompetitionPhase } from '@domain/competition.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { selectScreenTitleKey } from '../../lib/navigation.core';
import type { SignedInMember } from '../../lib/queries/account.queries';
import type { RankedMember } from '../../lib/queries/standings.queries';
import { ScoreFigure } from '../atoms/ScoreFigure';
import { GoalStarburst } from './GoalStarburst';
import { composeOwnScore } from './own-score.core';
import { FittedName } from '../atoms/FittedName';

interface OwnScoreProps {
  readonly member: SignedInMember;
  readonly ranking: readonly RankedMember[];
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint organism-presentational
export function OwnScore({ member, ranking, phase }: OwnScoreProps) {
  const { t } = useTranslation();
  const { placeKey, rank, points, figureSize } = composeOwnScore(member.id, ranking, phase);
  const isOver = phase === 'over';
  return (
    <header className="relative flex h-(--score-height) shrink-0 flex-col px-5 pt-[max(0.125rem,min(1.5rem,var(--score-height)-7.75rem+var(--shell-shortage)*0.42))] lg:pl-0">
      <h1
        className={clsx(
          isOver
            ? 'mb-[calc(0.5rem-var(--shell-shortage)*0.045)] pt-[calc(var(--shell-shortage)*0.016)] font-display text-[length:calc(var(--score-height)*0.245-var(--shell-shortage)*0.016)] leading-none uppercase'
            : 'sr-only',
        )}
      >
        {t(selectScreenTitleKey('standings', phase))}
      </h1>
      <p
        className={clsx(
          'flex items-baseline text-[1.0625rem] leading-tight font-bold whitespace-pre',
          isOver ? 'pr-34' : 'pr-(--score-name-end)',
        )}
      >
        <FittedName>{member.pseudo}</FittedName>
        {placeKey === null ? null : <span className="shrink-0">{t(placeKey, { rank })}</span>}
      </p>
      <p className="mt-[calc(0.5rem-var(--shell-shortage)*0.045)] flex">
        <ScoreFigure size={figureSize}>{points}</ScoreFigure>
        <span className="sr-only">{t('standings.points', { count: points })}</span>
      </p>
      <span className="absolute top-[min(2.875rem,var(--score-height)-var(--burst-size)-0.0625rem-var(--shell-shortage)*0.055)] right-5">
        <GoalStarburst goalPoints={member.goalPoints} phase={phase} />
      </span>
    </header>
  );
}
