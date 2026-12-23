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

interface OwnScoreProps {
  readonly member: SignedInMember;
  readonly ranking: readonly RankedMember[];
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint organism-presentational
export function OwnScore({ member, ranking, phase }: OwnScoreProps) {
  const { t } = useTranslation();
  const { placeKey, rank, points, figureSize } = composeOwnScore(member.id, ranking, phase);
  return (
    <header className="flex h-51 shrink-0 items-start justify-between gap-2 px-5 pt-6 lg:h-51.5 lg:pl-0">
      <div className="flex min-w-0 flex-col">
        <h1
          className={clsx(
            phase === 'over'
              ? 'mb-3 font-display text-[3.125rem] leading-none uppercase'
              : 'sr-only',
          )}
        >
          {t(selectScreenTitleKey('standings', phase))}
        </h1>
        <p className="truncate text-[1.0625rem] leading-tight font-bold">
          {t(placeKey, { pseudo: member.pseudo, rank })}
        </p>
        <p className="mt-2 flex">
          <ScoreFigure size={figureSize}>{points}</ScoreFigure>
          <span className="sr-only">{t('standings.points', { count: points })}</span>
        </p>
      </div>
      <span className="mt-5.5 shrink-0">
        <GoalStarburst goalPoints={member.goalPoints} phase={phase} />
      </span>
    </header>
  );
}
