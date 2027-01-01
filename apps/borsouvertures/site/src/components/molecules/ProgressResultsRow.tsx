import { useTranslation } from 'react-i18next';
import { ResultsBar } from '@/components/atoms/ResultsBar';
import { computeWinPercent, type GameResults } from '@/ratings/opening-performance.core';

interface ProgressResultsRowProps {
  name: string;
  results: GameResults;
}

// @FollowsBlueprint molecule-presentational
export function ProgressResultsRow({ name, results }: ProgressResultsRowProps) {
  const { t } = useTranslation();
  const { games, wins, draws, losses } = results;
  return (
    <li className="flex flex-col gap-1 py-3 short:py-2 with-offer:shorter:py-0.5 border-b border-rule last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 font-heading font-heavy leading-tight">{name}</h3>
        <span className="shrink-0 text-sm tabular-nums">
          {t('progress.openings.games-count', { count: games })}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <ResultsBar
          label={t('progress.openings.results', { wins, draws, losses })}
          wins={wins}
          draws={draws}
          losses={losses}
        />
        <span className="w-34 shrink-0 text-right font-bold leading-tight tabular-nums">
          {t('progress.openings.win-percent', { percent: computeWinPercent(results) })}
        </span>
      </div>
    </li>
  );
}
