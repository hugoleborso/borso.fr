import type { PlayerColour } from '@domain/game-settings.types';
import { type NamedSeat, useSeatName } from '@site/lib/player-name.hook';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { DieFaceMark } from '@site/components/atoms/replay/DieFaceMark';
import { RECORD_LABEL_KEY, type RecordLine } from '@site/lib/replay/replay-record.core';
import { shortenNickname } from '@site/lib/nickname.utils';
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
      className="bg-parchment-light shadow-field border-parchment-edge flex h-11 narrow:h-auto narrow:min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full narrow:py-0.5 border px-3.5 text-caption"
      aria-live="polite"
    >
      <GameIcon concept="marker.log" size={18} />
      {line === null ? (
        <span className="text-ink-soft truncate">{t('log.start')}</span>
      ) : (
        <>
          {seat === null ? null : (
            <span className="flex max-w-26 shrink-0 items-center gap-1 font-medium">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full border"
                style={{
                  backgroundColor: paintPlayerColour(seat.colour).fill,
                  borderColor: paintPlayerColour(seat.colour).edge,
                }}
              />
              <span className="truncate leading-4" title={nameSeat(seat)} aria-hidden="true">
                {shortenNickname(nameSeat(seat))}
              </span>
              <span className="sr-only">{nameSeat(seat)}</span>
            </span>
          )}
          {line.actionType === null ? null : (
            <ConceptIcon
              concept={`action.${line.actionType}`}
              colour={seat?.colour ?? null}
              size={16}
            />
          )}
          <span className="leading-4">{t(RECORD_LABEL_KEY[line.label])}</span>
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
