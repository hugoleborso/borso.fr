import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { GameProgressBar } from '@/components/atoms/GameProgressBar';
import type { GameAnalysisProgress, GameAnalysisStatus } from '@/games/game-analysis.types';
import { selectAnalysisShare, selectGamePosition } from '@/games/game-analysis-view.core';
import type { AnalysisOffer } from '@/games/game-list.core';
import { OFFER_KEY_BY_KIND } from './game-labels.core';

const NOTE_KEY_BY_STATUS = {
  idle: null,
  running: null,
  done: null,
  stopped: 'games.analysis.stopped',
  failed: 'games.analysis.failed',
} as const satisfies Record<GameAnalysisStatus, string | null>;

interface GameAnalysisPanelProps {
  offer: AnalysisOffer | null;
  progress: GameAnalysisProgress;
  onAnalyse: () => void;
  onStop: () => void;
}

function RunningAnalysis({
  progress,
  onStop,
}: Pick<GameAnalysisPanelProps, 'progress' | 'onStop'>) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex items-center justify-between gap-3 shorter:flex-col shorter:items-stretch shorter:gap-1 shorter:text-center">
        <p className="font-bold tabular-nums">
          {t('games.analysis.progress', {
            position: selectGamePosition(progress),
            total: progress.totalGames,
          })}
        </p>
        <Button label={t('games.analysis.stop')} onActivate={onStop} />
      </div>
      <GameProgressBar
        label={t('games.analysis.progress-label')}
        share={selectAnalysisShare(progress)}
      />
    </>
  );
}

function OfferedAnalysis({
  offer,
  progress,
  onAnalyse,
}: Pick<GameAnalysisPanelProps, 'progress' | 'onAnalyse'> & { offer: AnalysisOffer }) {
  const { t } = useTranslation();
  const noteKey = NOTE_KEY_BY_STATUS[progress.status];
  return (
    <>
      {noteKey === null ? null : <p role="status">{t(noteKey)}</p>}
      <Button
        label={t(OFFER_KEY_BY_KIND[offer.kind], { count: offer.count })}
        variant="primary"
        onActivate={onAnalyse}
      />
    </>
  );
}

function AnalysisCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <div className="flex flex-col gap-3 py-3 shorter:gap-1 shorter:-mx-3 shorter:my-auto shorter:pt-2 shorter:pb-0.5 shorter:has-[p]:pt-1 shorter:has-[[role=progressbar]]:pb-1 shorter:[&_p]:mb-1 shorter:[&_button>span]:text-base shorter:[&_button>span]:leading-tight shorter:[&_p]:text-sm shorter:[&_p]:text-center shorter:[&_p]:leading-tight">
        {children}
      </div>
    </Card>
  );
}

// @FollowsBlueprint molecule-presentational
export function GameAnalysisPanel({ offer, progress, onAnalyse, onStop }: GameAnalysisPanelProps) {
  const isRunning = progress.status === 'running';
  if (isRunning) {
    return (
      <AnalysisCard>
        <RunningAnalysis progress={progress} onStop={onStop} />
      </AnalysisCard>
    );
  }
  if (offer === null) return null;
  return (
    <AnalysisCard>
      <OfferedAnalysis offer={offer} progress={progress} onAnalyse={onAnalyse} />
    </AnalysisCard>
  );
}
