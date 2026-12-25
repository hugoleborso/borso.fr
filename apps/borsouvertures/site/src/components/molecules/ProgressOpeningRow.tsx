import { useTranslation } from 'react-i18next';
import { WORDINGS_BY_ADVICE } from '@/coach/coach-wording.core';
import { ProgressFigure } from '@/components/atoms/ProgressFigure';
import type { OpeningProgressRow } from '@/ratings/opening-progress.core';
import { readPerformance, readStanding } from '@/ratings/progress-wording.core';
import type { RatingGap } from '@/ratings/rating-gap.core';

interface GapNoteProps {
  name: string;
  gap: RatingGap;
}

interface ProgressOpeningRowProps {
  name: string;
  row: OpeningProgressRow;
}

function GapNote({ name, gap }: GapNoteProps) {
  const { t } = useTranslation();
  if (gap.verdict === 'balanced') return null;
  const [key] = WORDINGS_BY_ADVICE[gap.verdict];
  return (
    <p className="font-bold leading-snug shorter:text-sm shorter:leading-tight">
      {t(key, { opening: name, gap: Math.abs(gap.gap) })}
    </p>
  );
}

// @FollowsBlueprint molecule-presentational
export function ProgressOpeningRow({ name, row }: ProgressOpeningRowProps) {
  const { t } = useTranslation();
  return (
    <li className="flex flex-col gap-2 shorter:gap-1 py-3 shorter:py-1.5 border-b border-rule last:border-b-0">
      <h3 className="font-heading font-heavy leading-tight">{name}</h3>
      <div className="grid grid-cols-2 shorter:grid-cols-[auto_1fr] gap-3 shorter:gap-y-1">
        <ProgressFigure
          label={t('progress.openings.training')}
          reading={readStanding(row.training)}
          notesPlaceWhenShorter="beside"
        />
        <ProgressFigure
          label={t('progress.openings.games')}
          reading={readPerformance(row.games)}
          notesPlaceWhenShorter="beside"
        />
      </div>
      {row.gap === null ? null : <GapNote name={name} gap={row.gap} />}
    </li>
  );
}
