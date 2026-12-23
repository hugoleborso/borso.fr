import { useTranslation } from 'react-i18next';
import {
  deriveMonthScore,
  formatMonthNumber,
  formatScore,
  listChosenCoverImages,
  listMonthCoverImages,
  selectCompletionRatio,
} from '../../labours/labours.core';
import type { Month } from '../../labours/labours.types';
import { ProgressBar } from '../atoms/ProgressBar';
import { ChallengeRow } from './ChallengeRow';

interface FeaturedMonthProps {
  month: Month;
  year: number;
}

// @FollowsBlueprint organism-presentational
export function FeaturedMonth({ month, year }: FeaturedMonthProps) {
  const { t } = useTranslation();
  const score = deriveMonthScore(month);
  const monthName = t(month.nameKey);
  const coverAlternativeText = t('twelve-labours.featured.cover-alt', { month: monthName });

  return (
    <article className="grid min-h-40 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-3 border-t border-labours-rule pt-3 labours-stack:min-h-0 labours-stack:grid-cols-[320px_minmax(0,1fr)] labours-stack:grid-rows-1 labours-stack:gap-12 labours-stack:pt-5">
      <div className="flex min-h-0 flex-col gap-2 labours-stack:gap-4">
        <div className="flex items-end justify-between gap-3 labours-stack:flex-col-reverse labours-stack:items-stretch labours-stack:gap-4">
          <h2 className="m-0 font-labours-serif text-[36px] leading-[0.9] font-normal tracking-[-0.02em] text-labours-ink labours-stack:text-[72px]">
            {monthName}.
          </h2>
          <div className="flex shrink-0 flex-col items-end gap-0.5 labours-stack:flex-row labours-stack:items-baseline labours-stack:justify-between">
            <div className="font-labours-sans text-[11px] font-semibold tracking-[0.12em] text-labours-accent uppercase">
              {t('twelve-labours.featured.label', {
                month: formatMonthNumber(month.monthNumber),
                year,
              })}
            </div>
            <div className="font-labours-sans text-[13px] text-labours-muted">
              {t('twelve-labours.featured.score', {
                count: score.completed,
                completed: formatScore(score.completed),
                total: score.total,
              })}
            </div>
          </div>
        </div>
        <ProgressBar ratio={selectCompletionRatio(score)} tone="month" />
        {listMonthCoverImages(month).map((coverImage) => (
          <img
            key={coverImage}
            src={coverImage}
            alt={coverAlternativeText}
            className="hidden min-h-0 w-full flex-1 object-contain object-left-top labours-stack:block"
          />
        ))}
      </div>
      {/* eslint-disable-next-line borso/no-vertical-scroll-container -- the challenges of the chosen month, the one list of a page that does not scroll itself */}
      <ol className="m-0 flex min-h-0 list-none flex-col gap-4 overflow-y-auto overscroll-contain p-0">
        {listChosenCoverImages(month).map((coverImage) => (
          <li key={coverImage} className="labours-stack:hidden">
            <img src={coverImage} alt={coverAlternativeText} className="block h-auto w-full" />
          </li>
        ))}
        {month.challenges.map((challenge, index) => (
          <ChallengeRow
            key={challenge.titleKey}
            challenge={challenge}
            position={index + 1}
            isLastRow={index === month.challenges.length - 1}
          />
        ))}
      </ol>
    </article>
  );
}
