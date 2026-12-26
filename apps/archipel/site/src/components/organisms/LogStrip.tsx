import type { SeatIndex } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { LogLine, type LogSeat } from '@site/components/molecules/LogLine';
import type { LogEntry } from '@site/lib/log-entries.core';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface LogStripProps {
  readonly latest: LogEntry | null;
  readonly shakeKey: number;
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (entry: LogEntry) => string;
  readonly onOpenLog: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function LogStrip({
  latest,
  shakeKey,
  seatOf,
  sentenceOf,
  onOpenLog,
  children,
}: LogStripProps) {
  const { t } = useTranslation('game');
  const isRefusal = latest?.refusal != null;
  return (
    <div className="flex h-12 shrink-0 gap-1" data-testid="log-strip">
      <button
        type="button"
        onClick={onOpenLog}
        aria-label={t('logStrip')}
        className={clsx(
          'raised-button face-quiet rounded-3xl flex h-12 min-w-0 flex-1 items-center gap-2 overflow-hidden px-3.5',
          { 'animate-shake': isRefusal },
        )}
        key={shakeKey}
      >
        <GameIcon concept="marker.log" size={20} className="text-ink-soft shrink-0" />
        {latest === null ? null : (
          <LogLine
            actor={latest.seat === null ? null : seatOf(latest.seat)}
            parts={latest.parts}
            seatOf={seatOf}
            sentence={sentenceOf(latest)}
            isRefusal={isRefusal}
            isCompact
          />
        )}
      </button>
      {children}
    </div>
  );
}
