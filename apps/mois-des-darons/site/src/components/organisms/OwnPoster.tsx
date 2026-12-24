/** @Feature account */

import type { CompetitionPhase } from '@domain/competition.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { SignedInMember } from '../../lib/queries/account.queries';
import { useStandings } from '../../lib/queries/standings.queries';
import { type PosterNameFit, selectPosterNameFit } from '../atoms/poster-name.core';
import { ScoreFigure } from '../atoms/ScoreFigure';
import { GoalStarburst } from './GoalStarburst';
import { composeOwnScore } from './own-score.core';
import { PortraitPicker } from './PortraitPicker';

const CLASS_BY_FIT: Readonly<Record<PosterNameFit, string>> = {
  shortest: 'text-[length:min(3rem,12.8vw)] lg:text-6xl',
  short: 'text-[length:min(3rem,12.8vw)] lg:text-6xl',
  medium: 'text-[length:min(2.25rem,9.6vw)] lg:text-5xl',
  long: 'text-[length:min(1.5rem,6.4vw)] lg:text-4xl',
  longest: 'text-[length:min(1.125rem,4.8vw)] lg:text-2xl',
};

const LONG_SCORE = 1_000;

interface OwnPosterProps {
  readonly member: SignedInMember;
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint organism-presentational
export function OwnPoster({ member, phase }: OwnPosterProps) {
  const { t } = useTranslation();
  const standings = useStandings();
  const ranking = standings.data?.ranking ?? null;
  const points = ranking === null ? null : composeOwnScore(member.id, ranking, phase).points;

  return (
    <header className="relative flex flex-col gap-4 overflow-x-clip px-5 pt-[calc(1.5rem-var(--install-height)/4)] pb-[calc(1.25rem-var(--install-height)/6)] lg:px-0">
      <span
        aria-hidden="true"
        className="absolute inset-x-[-10%] top-17.5 h-25 origin-left -rotate-4 bg-brick lg:top-20 lg:h-34"
      />
      <div className="relative flex items-start justify-between gap-3 lg:pr-5">
        <PortraitPicker member={member} isFrozen={phase === 'over'} />
        <span className="mt-2.5 flex shrink-0 lg:mt-8.5">
          <GoalStarburst goalPoints={member.goalPoints} phase={phase} isChangeable />
        </span>
      </div>
      <div className="relative flex min-h-18 items-end justify-between gap-4 lg:pr-5">
        <h1
          className={clsx(
            'min-w-0 pb-1 font-display leading-[1.1] wrap-break-word text-balance uppercase lg:leading-[1.1]',
            CLASS_BY_FIT[selectPosterNameFit(member.pseudo)],
          )}
        >
          {member.pseudo}
        </h1>
        {points === null ? null : (
          <p className="flex shrink-0">
            <ScoreFigure size={points >= LONG_SCORE ? 'small' : 'medium'}>{points}</ScoreFigure>
            <span className="sr-only">{t('standings.points', { count: points })}</span>
          </p>
        )}
      </div>
    </header>
  );
}
