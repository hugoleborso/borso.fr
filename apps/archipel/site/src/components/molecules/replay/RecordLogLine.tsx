import type { PlayerColour } from '@domain/game-settings.types';
import { type NamedSeat, useSeatName } from '@site/lib/player-name.hook';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { DieFaceMark } from '@site/components/atoms/replay/DieFaceMark';
import { RECORD_LABEL_KEY, type RecordLine } from '@site/lib/replay/replay-record.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { useTranslation } from 'react-i18next';

export interface LineSeat extends NamedSeat {
  readonly colour: PlayerColour;
}

interface RecordLogLineProps {
  readonly line: RecordLine | null;
  readonly seat: LineSeat | null;
}

// @FollowsBlueprint molecule-presentational
export function RecordLogLine({ line, seat }: RecordLogLineProps) {
  const { t } = useTranslation('replay');
  const nameSeat = useSeatName();
  return (
    <p
      className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex min-h-11 min-w-0 flex-1 items-center gap-1.5 border-[1.5px] px-2.5 text-sm"
      aria-live="polite"
    >
      <GameIcon concept="marker.log" size={18} />
      {line === null ? (
        <span className="text-ink-soft truncate">{t('log.start')}</span>
      ) : (
        <>
          {seat === null ? null : (
            <span className="font-display flex min-w-0 items-center gap-1">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full border"
                style={{
                  backgroundColor: paintPlayerColour(seat.colour).fill,
                  borderColor: paintPlayerColour(seat.colour).edge,
                }}
              />
              <span className="truncate">{nameSeat(seat)}</span>
            </span>
          )}
          {line.actionType === null ? null : (
            <GameIcon concept={`action.${line.actionType}`} size={16} />
          )}
          <span className="truncate">{t(RECORD_LABEL_KEY[line.label])}</span>
          {line.dice === null ? null : (
            <span className="flex shrink-0 gap-0.5">
              <DieFaceMark face={line.dice[0]} />
              <DieFaceMark face={line.dice[1]} />
            </span>
          )}
        </>
      )}
    </p>
  );
}
