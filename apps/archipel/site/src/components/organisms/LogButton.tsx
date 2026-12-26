import type { SeatIndex } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { LogLine } from '@site/components/molecules/LogLine';
import type { LogSeat } from '@site/lib/log-line.core';
import type { LogButtonShape } from '@site/lib/log-button.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

export interface LogButtonProps {
  readonly shape: LogButtonShape;
  readonly latest: LogEntry | null;
  readonly shakeKey: number;
  readonly seatOf: (seat: SeatIndex) => LogSeat | null;
  readonly sentenceOf: (entry: LogEntry) => string;
  readonly onOpenLog: () => void;
}

const ICON_SIZE = 20;

// @FollowsBlueprint organism-presentational
export function LogButton({
  shape,
  latest,
  shakeKey,
  seatOf,
  sentenceOf,
  onOpenLog,
}: LogButtonProps) {
  const { t } = useTranslation('game');
  const isRound = shape === 'round';
  const isRefusal = shape === 'refusal';
  return (
    <button
      type="button"
      onClick={onOpenLog}
      aria-label={t('logStrip')}
      className={clsx(
        'raised-button face-quiet relative flex h-11 items-center rounded-full',
        isRound ? 'w-11 shrink-0 justify-center' : 'min-w-0 flex-1 gap-2 pr-3.5 pl-3',
        { 'animate-shake': isRefusal },
      )}
      key={shakeKey}
      data-testid="log-button"
      data-shape={shape}
    >
      <GameIcon concept="marker.log" size={ICON_SIZE} className="shrink-0" />
      {isRound || latest === null ? null : (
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
  );
}
