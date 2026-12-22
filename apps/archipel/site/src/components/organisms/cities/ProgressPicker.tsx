import type { ProgressCardPlay } from '@domain/cities/cities.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import { readPickedCard, readProgressAim } from '@site/lib/cities-screen.core';
import { selectCardLabelKey, selectTrackLabelKey } from '@site/lib/game-labels.core';
import { listDieChoices, listSeatChoices, listTrackChoices } from '@site/lib/progress-picks.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

export interface ShownSeat {
  readonly name: string;
  readonly colour: PlayerColour;
}

interface ProgressPickerProps {
  readonly plays: readonly ProgressCardPlay[];
  readonly picked: ProgressCardPlay | null;
  readonly seatOf: (seat: SeatIndex) => ShownSeat | null;
  readonly onPick: (play: ProgressCardPlay | null) => void;
}

// @FollowsBlueprint organism-presentational
export function ProgressPicker({ plays, picked, seatOf, onPick }: ProgressPickerProps) {
  const { t } = useTranslation('cities');
  const { t: translateGame } = useTranslation('game');
  const aim = readProgressAim(plays);
  const isCardPick = aim === 'card';
  const isDicePick = aim === 'dice';
  const isTrackPick = aim === 'track';
  const isSeatPick = aim === 'seat';
  const dieRows = listDieChoices(plays, picked);
  const tracks = listTrackChoices(plays, picked);
  const victims = listSeatChoices(plays, picked).flatMap((choice) => {
    const shown = seatOf(choice.seat);
    return shown === null ? [] : [{ ...choice, shown, paint: paintPlayerColour(shown.colour) }];
  });
  return (
    <>
      {isCardPick ? (
        <div className="flex items-center gap-2">
          <GameIcon concept="action.take-cards" size={20} className="text-yes shrink-0" />
          {plays.map((option) => {
            const card = readPickedCard(option);
            if (card === null) return null;
            const isPicked = picked === option;
            return (
              <ResourceCard
                key={card}
                card={card}
                size="small"
                label={translateGame(selectCardLabelKey(card))}
                count={null}
                isRaised={isPicked}
                isDimmed={!isPicked}
                onPress={() => onPick(option)}
              />
            );
          })}
        </div>
      ) : null}
      {isDicePick
        ? dieRows.map((row, index) => (
            <div key={index} className="flex items-center justify-between gap-1">
              {row.map((die) => (
                <IconButton
                  key={die.value}
                  concept={`die.${die.value}`}
                  label={t('progress.die', { index: die.index + 1, value: die.value })}
                  size="square"
                  tone={die.isPicked ? 'chosen' : 'plain'}
                  isPressed={die.isPicked}
                  isDisabled={die.play === null}
                  onPress={() => onPick(die.play)}
                />
              ))}
            </div>
          ))
        : null}
      {isTrackPick ? (
        <div className="flex items-center justify-center gap-3">
          {tracks.map((option) => (
            <IconButton
              key={option.track}
              concept={`track.${option.track}`}
              label={t(selectTrackLabelKey(option.track))}
              size="square"
              tone={option.isPicked ? 'chosen' : 'plain'}
              isPressed={option.isPicked}
              onPress={() => onPick(option.play)}
            />
          ))}
        </div>
      ) : null}
      {isSeatPick ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {victims.map((option) => (
            <button
              key={option.seat}
              type="button"
              aria-label={option.shown.name}
              aria-pressed={option.isPicked}
              onClick={() => onPick(option.play)}
              className={clsx(
                'pressable bg-parchment rounded-panel shadow-panel flex min-h-12 max-w-40 min-w-0 items-center gap-2 border-t-4 px-2 py-1',
                { 'ring-ink ring-2': option.isPicked },
              )}
              style={{ borderTopColor: option.paint.body }}
            >
              <ColourDisc fill={option.paint.body} ink={option.paint.ink} size={28} />
              <span className="line-clamp-2 text-left text-sm wrap-anywhere">
                {option.shown.name}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
